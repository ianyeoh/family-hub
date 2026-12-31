;(function applyStoredThemeBeforePaint() {
  function readStoredTheme() {
    try {
      return localStorage.getItem('fh.theme')
    } catch {
      return null
    }
  }

  var stored = readStoredTheme()
  var explicit = stored === 'light' || stored === 'dark' ? stored : null
  var deviceIsDark =
    !!window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
  var theme = explicit || (deviceIsDark ? 'dark' : 'light')
  var colours = { light: '#f5f0e6', dark: '#171411' }
  var bar = document.querySelector('meta[name="theme-color"]')

  if (explicit) document.documentElement.setAttribute('data-theme', explicit)
  if (bar) bar.setAttribute('content', colours[theme])
})()
