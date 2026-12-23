import type { ClientModule } from 'claude-code'

export type HitProps = { id: string }
const refs = new WeakMap<object, { id: string; isDown: boolean }>()

// A clear sheet over a row, so that the whole of it takes the click and not its name alone.
const Hit: ClientModule<HitProps> = (props, surface) => {
  const { Box } = surface.elements
  const known = refs.get(surface)
  if (known) known.id = props.id
  else {
    const ref = { id: props.id, isDown: false }
    refs.set(surface, ref)
    surface.onPointer(e => {
      if ((e.button ?? 'left') !== 'left') return
      if (e.type === 'down') ref.isDown = true
      else if (e.type === 'up' && ref.isDown) {
        ref.isDown = false
        surface.post({ press: ref.id })
      }
    })
  }
  return <Box width="100%" height="100%" />
}

export default Hit
