// Turns an app's folder into pieces of code that the builder on the phone can check and load. The kit and the toolbox stay outside it.
const { existsSync, readdirSync, readFileSync, statSync } = require('node:fs')
const { createHash } = require('node:crypto')
const { dirname, join, relative, resolve } = require('node:path')
process.env.BABEL_ENV = 'production' // Leaves file names and maps out of what is sent.
const babel = require('@babel/core')
const preset = require.resolve('babel-preset-expo', { paths: [require.resolve('expo/package.json')] })

/** The same words that `src/apps/apps.test.ts` refuses. The phone checks nothing by reading, so it is done here, before sending. */
const BANNED = /\b(globalThis|NativeModules|TurboModuleRegistry|requireNativeModule|eval|WebView)\b|\bFunction\s*\(|\.constructor\b/

/** Makes every loop give up after a second, because nothing outside can stop one. Only drafts have this. */
const guard = ({ template, types: t }) => ({
  visitor: {
    // Settings of a build mean nothing to a draft.
    MemberExpression(path) {
      if (path.get('object').matchesPattern('process.env')) path.replaceWith(path.node.property.name === 'NODE_ENV' ? t.stringLiteral('production') : t.identifier('undefined'))
    },
    Loop(path) {
      if (path.node.guarded) return
      path.node.guarded = true
      const start = path.scope.generateUidIdentifier('start')
      path.ensureBlock()
      path.get('body').unshiftContainer('body', template.statement('if (Date.now() - START > 1000) throw new Error("A loop never ended")')({ START: start }))
      // Inside a label, the declaration goes before the label.
      ;(path.parentPath.isLabeledStatement() ? path.parentPath : path).insertBefore(t.variableDeclaration('const', [t.variableDeclarator(start, t.callExpression(t.memberExpression(t.identifier('Date'), t.identifier('now')), []))]))
    },
  },
})

/** Marks what `src/apps/builder/check.ts` wants to see: names worked out while running, and changes to an object. */
const mark = ({ types: t, parseSync, transformFromAstSync }) => {
  const by = (name, node) => (t.isCallExpression(node) && t.isIdentifier(node.callee, { name }) ? node : t.callExpression(t.identifier(name), [node]))
  const plain = (n) => t.isStringLiteral(n) || t.isNumericLiteral(n)
  const keys = {
    MemberExpression(p) { if (p.node.computed && !plain(p.node.property)) p.node.property = by('_k', p.node.property) },
    OptionalMemberExpression(p) { if (p.node.computed && !plain(p.node.property)) p.node.property = by('_k', p.node.property) },
    'ObjectProperty|ObjectMethod|ClassMethod|ClassProperty'(p) { if (p.node.computed && !plain(p.node.key)) p.node.key = by('_k', p.node.key) },
  }
  const write = (n) => {
    if ((t.isMemberExpression(n) || t.isOptionalMemberExpression(n)) && !t.isSuper(n.object) && !(t.isIdentifier(n.object) && ['exports', 'module'].includes(n.object.name))) n.object = by('_w', n.object)
    else if (t.isObjectPattern(n)) n.properties.forEach((p) => write(t.isRestElement(p) ? p.argument : p.value))
    else if (t.isArrayPattern(n)) n.elements.forEach((e) => e && write(e))
    else if (t.isAssignmentPattern(n)) write(n.left)
    else if (t.isRestElement(n)) write(n.argument)
  }
  /** The compiler passes exports along with getters. A draft may not make those, so they become plain values, once everything is loaded. */
  const passed = (n) => {
    const call = t.isExpressionStatement(n) && t.isCallExpression(n.expression) ? n.expression : null, says = call && babel.template.ast
    if (!call || !t.isMemberExpression(call.callee)) return null
    const { callee, arguments: [to, name, how] } = call
    if (t.isIdentifier(callee.object, { name: 'Object' }) && t.isIdentifier(callee.property, { name: 'defineProperty' }) && t.isIdentifier(to, { name: 'exports' }) && t.isStringLiteral(name) && t.isObjectExpression(how)) {
      const get = how.properties.find((x) => x.key?.name === 'get')
      return get ? t.expressionStatement(t.assignmentExpression('=', t.memberExpression(t.identifier('exports'), t.stringLiteral(name.value), true), get.value.body.body[0].argument)) : null
    }
    const from = callee.object
    if (t.isIdentifier(callee.property, { name: 'forEach' }) && t.isCallExpression(from) && t.isMemberExpression(from.callee) && t.isIdentifier(from.callee.object, { name: 'Object' }) && t.isIdentifier(from.callee.property, { name: 'keys' }) && t.isFunction(to) && babel.transformFromAstSync(t.file(t.program([t.cloneNode(n)])), undefined, { configFile: false, babelrc: false }).code.includes('defineProperty(exports'))
      return says(`{ const { default: _, ...rest } = ${from.arguments[0].name}; Object.assign(exports, rest) }`)
    return null
  }
  return {
    visitor: {
      Program(p) {
        const { body } = p.node, along = []
        p.node.body = body.filter((n) => { const as = passed(n); if (as) along.push(as); return !as })
        const last = p.node.body.findLastIndex((n) => t.isVariableDeclaration(n) && /\brequire\(/.test(babel.transformFromAstSync(t.file(t.program([t.cloneNode(n)])), undefined, { configFile: false, babelrc: false }).code))
        p.node.body.splice(last + 1, 0, ...along)
      },
      ...keys,
      // A class that builds on another gets its fields right after `super()`, as ordinary changes to `this`.
      Class(p) {
        const own = p.get('body.body').filter((m) => p.node.superClass && m.isClassProperty() && !m.node.static)
        if (!own.length) return
        const name = p.scope.generateUid('fields').replace(/^_+/, ''), call = () => t.callExpression(t.memberExpression(t.thisExpression(), t.identifier(name)), [])
        const lines = own.map((m) => t.expressionStatement(t.assignmentExpression('=', t.memberExpression(t.thisExpression(), m.node.key, m.node.computed || !t.isIdentifier(m.node.key)), m.node.value ?? t.identifier('undefined'))))
        for (const m of own) m.remove()
        const had = p.get('body.body').find((m) => m.isClassMethod({ kind: 'constructor' }))
        if (!had) p.get('body').unshiftContainer('body', t.classMethod('constructor', t.identifier('constructor'), [t.restElement(t.identifier('all'))], t.blockStatement([t.expressionStatement(t.callExpression(t.super(), [t.spreadElement(t.identifier('all'))])), t.expressionStatement(call())])))
        else had.traverse({ Class: (c) => c.skip(), CallExpression(c) { if (t.isSuper(c.node.callee)) { c.replaceWith(t.sequenceExpression([c.node, call(), t.thisExpression()])); c.skip() } } })
        p.get('body').pushContainer('body', t.classMethod('method', t.identifier(name), [], t.blockStatement(lines)))
      },
      AssignmentExpression(p) { write(p.node.left) },
      UpdateExpression(p) { write(p.node.argument) },
      UnaryExpression(p) { if (p.node.operator === 'delete') write(p.node.argument) },
      'ForInStatement|ForOfStatement'(p) { if (!t.isVariableDeclaration(p.node.left)) write(p.node.left) },
      // The animation thread gets its code as text.
      VariableDeclarator(p) {
        const text = /^_worklet_\w+_init_data$/.test(p.node.id.name ?? '') && p.node.init?.properties?.find((x) => (x.key.name ?? x.key.value) === 'code')
        if (!text) return
        const plug = () => ({ visitor: keys })
        text.value = t.stringLiteral(babel.transformSync(text.value.value, { babelrc: false, configFile: false, compact: true, sourceType: 'script', plugins: [plug] }).code.replace(/;$/, ''))
      },
    },
  }
}

class CantPack extends Error {}
exports.CantPack = CantPack

const cache = new Map()
function compile(root, file) {
  const at = statSync(file).mtimeMs, had = cache.get(file)
  if (had?.at === at) return had.code
  const source = readFileSync(file, 'utf8'), name = relative(root, file)
  const bad = BANNED.exec(source)
  if (bad) throw new CantPack(`${name} uses "${bad[0]}", which an app may not.`)
  let code
  try {
    code = file.endsWith('.json')
      ? `module.exports=JSON.parse(${JSON.stringify(JSON.stringify(JSON.parse(source)))})`
      : babel.transformSync(source, {
          filename: file, cwd: root, babelrc: false, configFile: false, compact: true, presets: [[preset, {}]], plugins: [guard],
          caller: { name: 'metro', bundler: 'metro', platform: 'ios', engine: 'hermes', isDev: false, supportsStaticESM: false },
        }).code
    if (!file.endsWith('.json')) code = babel.transformSync(code, { babelrc: false, configFile: false, compact: true, sourceType: 'script', plugins: [mark] }).code
  } catch (e) {
    throw new CantPack(String(e.message).replaceAll(`${root}/`, ''))
  }
  cache.set(file, { at, code })
  return code
}

const find = (path) => ['', '.ts', '.tsx', '/index.ts', '/index.tsx'].map((end) => path + end).find((p) => existsSync(p) && statSync(p).isFile())

/** The start of an app with many pages, such as Bucketwise: all of them by name, and its made-up data. `src/apps/builder/Routes.tsx` walks through them. */
const startOf = (folder, home) => {
  const pages = readdirSync(folder, { recursive: true }).map(String).filter((f) => /\.tsx$/.test(f)).sort()
  return {
    code: `require("./trial.ts").default();exports.default=require("builder/routes").routes({${pages.map((f) => `${JSON.stringify(`/${f.slice(0, -4)}`)}:()=>require(${JSON.stringify(f)})`).join()}},${JSON.stringify(JSON.parse(readFileSync(join(home, 'app.json'), 'utf8')).open)});`,
    uses: { './trial.ts': './trial.ts', 'builder/routes': 'builder/routes', ...Object.fromEntries(pages.map((f) => [f, `./${relative(home, join(folder, f))}`])) },
    wanted: [join(home, 'trial.ts'), ...pages.map((f) => join(folder, f))],
  }
}

/** `root` is a checkout of this repository, `app` the folder of an app in it. `page` is one of the pages Claude drew beside it, such as `pages/start.tsx`. */
exports.pack = (root, app, page = 'Page.tsx') => {
  const home = resolve(root, 'src/apps', app), kit = resolve(root, 'src/kit')
  const screens = resolve(root, 'src/app', app), many = page === 'Page.tsx' && existsSync(join(home, 'trial.ts')) && startOf(screens, home)
  const files = new Map(), wanted = many ? many.wanted : [join(home, page)]
  if (many) files.set(join(home, page), { code: many.code, uses: many.uses })
  else if (!existsSync(wanted[0])) throw new CantPack('The app has no Page.tsx yet.')
  // What it shows on the Home Screen. Its page doesn't import that, so the phone asks for it by name, and for the data it draws.
  if (page === 'Page.tsx' && existsSync(join(home, 'widgets.ts'))) wanted.push(...['widgets.ts', 'store.ts'].map((f) => join(home, f)).filter(existsSync))
  // What it offers to other apps isn't on its page either. It is read by the same checks.
  if (page === 'Page.tsx' && existsSync(join(home, 'offers.ts'))) wanted.push(join(home, 'offers.ts'))
  while (wanted.length) {
    const file = wanted.pop()
    if (files.has(file)) continue
    const uses = {}
    const code = compile(root, file)
    files.set(file, { code, uses })
    for (const [, name] of code.matchAll(/\brequire\("([^"]+)"\)/g)) {
      if (!name.startsWith('.')) { uses[name] = name; continue }
      const path = resolve(dirname(file), name)
      if (path.startsWith(`${kit}/`)) { uses[name] = `kit/${relative(kit, path)}`; continue }
      const found = (path.startsWith(`${home}/`) || (many && path.startsWith(`${screens}/`))) && find(path)
      if (!found) throw new CantPack(`${relative(root, file)} imports "${name}", which is not in the app's folder or the kit.`)
      // Pages stay on the server when the app is kept.
      if (page === 'Page.tsx' && found.startsWith(`${home}/pages/`)) throw new CantPack(`${relative(root, file)} imports "${name}". The app may not use anything in pages/. Put it in the app's own folder first.`)
      uses[name] = `./${relative(home, found)}`
      wanted.push(found)
    }
  }
  return { files: Object.fromEntries([...files].map(([file, part]) => [`./${relative(home, file)}`, part])) }
}

const PAGE = /^[\w-]+\.tsx$/
/** The pages Claude drew beside an app, each ready to show. One that was drawn before stays exactly as it was until its own file changes, whatever happens to the app. */
exports.packPages = (root, app, had = {}) => {
  const home = join(resolve(root, 'src/apps', app), 'pages'), pages = {}, bad = []
  if (!existsSync(home)) return { pages, bad }
  const all = readdirSync(home, { recursive: true }).map(String).filter((f) => /\.(tsx?|json)$/.test(f)).sort(), read = (f) => readFileSync(join(home, f), 'utf8')
  // What pages share is in a folder of its own.
  const shared = all.filter((f) => !PAGE.test(f)).map(read).join('\0')
  for (const f of all) {
    const source = PAGE.test(f) ? read(f) : ''
    // An empty file is a page that was taken away.
    if (!source.trim()) continue
    const id = f.slice(0, -4), rev = createHash('sha256').update(`${source}\0${shared}`).digest('hex').slice(0, 16)
    if (had[id]?.rev === rev) { pages[id] = had[id]; continue }
    const [title, note = ''] = (/^\s*\/\/[ \t]*([^\n]+)/.exec(source)?.[1] ?? '').split('|').map((x) => x.trim())
    try { pages[id] = { rev, title: (title || id.replace(/[-_]+/g, ' ')).slice(0, 60), note: note.slice(0, 160), ...exports.pack(root, app, `pages/${f}`) } } catch (e) {
      if (!(e instanceof CantPack)) throw e
      bad.push(e.message)
      if (had[id]) pages[id] = had[id]
    }
  }
  return { pages, bad }
}
