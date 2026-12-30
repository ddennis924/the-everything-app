export default { getItemSync: (k: string) => localStorage.getItem(k), setItemSync: (k: string, v: string) => localStorage.setItem(k, v), removeItemSync: (k: string) => localStorage.removeItem(k) }
