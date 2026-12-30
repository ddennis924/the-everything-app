// Turns a draft's TypeScript into one piece of code the running app can load. Shared tools stay outside it.
const babel = require('@babel/core')
const preset = require.resolve('babel-preset-expo', { paths: [require.resolve('expo/package.json')] })

/** Makes every loop give up after a second, because nothing outside can stop one. */
const guard = ({ template, types: t }) => ({
  visitor: {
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

exports.pack = (source, { guarded = true } = {}) => {
  const root = require('path').resolve(__dirname, '..')
  const { code } = babel.transformSync(source, {
    filename: root + '/lab/drafts/draft.tsx', cwd: root, babelrc: false, configFile: false, compact: true,
    presets: [[preset, {}]], plugins: guarded ? [guard] : [],
    caller: { name: 'metro', bundler: 'metro', platform: 'ios', engine: 'hermes', isDev: false, supportsStaticESM: false },
  })
  return `var module={exports:{}},exports=module.exports;(function(require,module,exports){${code}\n})(host,module,exports);return module.exports`
}
