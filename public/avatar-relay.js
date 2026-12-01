'use strict'
;(() => {
  const device = document.getElementById('relayDevice')
  if (!device) return
  const output = document.getElementById('relayStatus')
  const button = document.getElementById('relaySwitch')
  let token = ''
  let loading = false
  async function load () {
    if (loading) return
    loading = true
    try {
      const response = await fetch('/api/relay/devices', { credentials: 'same-origin', cache: 'no-store' })
      if (!response.ok || response.redirected) throw Error('Sign in and refresh the page.')
      const result = await response.json()
      if (!result.ok) throw Error(result.error || 'Could not load desktops.')
      token = result.csrf
      const selected = device.value
      device.replaceChildren()
      for (const entry of result.devices) {
        const option = document.createElement('option')
        option.value = entry.id; option.textContent = entry.name + (entry.ready ? '' : ' — sign into VRChat'); option.disabled = !entry.ready
        device.appendChild(option)
      }
      if (result.devices.some(entry => entry.id === selected && entry.ready)) device.value = selected
      else device.value = result.devices.find(entry => entry.ready)?.id || ''
      if (!result.devices.length) { const option = document.createElement('option'); option.textContent = 'No connected desktops'; option.value = ''; device.appendChild(option) }
      output.textContent = result.devices.length ? 'Choose a desktop and avatar ID.' : 'Enable avatar relay in a paired desktop app to connect it.'
    } catch (error) { token = ''; device.replaceChildren(); output.textContent = error.message }
    finally { loading = false }
  }
  document.getElementById('relayRefresh').addEventListener('click', load)
  button.addEventListener('click', async () => {
    const avatarId = document.getElementById('relayAvatar').value.trim()
    if (!device.value || !token) { output.textContent = 'Refresh desktops and choose one signed into VRChat.'; return }
    if (!/^avtr_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(avatarId)) { output.textContent = 'Enter a valid avtr_ avatar ID.'; return }
    button.disabled = true; output.textContent = 'Waiting for the desktop to select the avatar…'
    try {
      const response = await fetch('/api/relay/avatar', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Relay-CSRF': token }, body: JSON.stringify({ deviceId: device.value, avatarId }), signal: AbortSignal.timeout(20000) })
      const result = await response.json()
      output.textContent = result.ok ? 'Desktop confirmed the avatar switch.' : result.error || 'Switch could not be confirmed.'
    } catch (_) { output.textContent = 'No confirmation received. Check VRChat before retrying.' }
    finally { button.disabled = false }
  })
  load()
})()
