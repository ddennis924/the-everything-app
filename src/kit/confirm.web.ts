export const confirm = (title: string, message: string, _action: string, onConfirm: () => void) => {
  if (window.confirm(`${title}\n${message}`)) onConfirm()
}
