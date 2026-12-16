// kitsunexus.onData runs each time something changes. You only get what widget.json lists
// under "permissions": world, players, music, heart, fps. Widgets can't use the internet.
const show = (id, text) => { document.getElementById(id).textContent = text }
kitsunexus.onData(data => {
  show('world', data.world.inWorld ? data.world.name : 'Not in a world')
  show('people', data.world.inWorld ? `${data.world.players} here · ${data.world.type} ${data.world.region}` : '')
  show('song', data.music ? data.music.title : 'No song')
  show('artist', data.music ? data.music.artist : '')
})
