/**
 * The sipa ball's picture: a small woven rattan ball with its shadow. The
 * weave turns as the ball rolls.
 */
import { Container, Graphics } from 'pixi.js'
import { OUTLINE } from './scene'

/** Ball radius on screen, px. */
export const BALL_PX = 17

export interface BallView {
  view: Container
  shadow: Graphics
  body: Container
  weave: Graphics
  /** Speed lines behind a fast ball, redrawn every frame. */
  trail: Graphics
}

export function drawBall(): BallView {
  const view = new Container()
  const shadow = new Graphics().ellipse(0, 0, BALL_PX * 0.95, BALL_PX * 0.42).fill({ color: 0x4a2c17, alpha: 0.22 })
  const body = new Container()
  const R = BALL_PX
  const base = new Graphics().circle(0, 0, R).fill(0xf2cf8e)
  // The weave: crossing rattan strips with small open holes between them.
  const weave = new Graphics()
  for (let k = 0; k < 3; k++) {
    const a = (k * Math.PI) / 3
    const cx = Math.cos(a)
    const sy = Math.sin(a)
    for (const off of [-0.45, 0.45]) {
      const ox = -sy * off * R
      const oy = cx * off * R
      weave.moveTo(ox - cx * R * 1.1, oy - sy * R * 1.1).lineTo(ox + cx * R * 1.1, oy + sy * R * 1.1)
    }
  }
  weave.stroke({ width: 3.6, color: 0xc98a42, cap: 'round' })
  for (const [hx, hy] of [
    [0, 0],
    [0.62, 0.05],
    [-0.62, -0.05],
    [0.3, 0.55],
    [-0.3, -0.55],
    [0.32, -0.52],
    [-0.32, 0.52],
  ]) {
    weave.circle(hx * R, hy * R, R * 0.09).fill(0x9a5f2c)
  }
  const mask = new Graphics().circle(0, 0, R - 0.5).fill(0xffffff)
  weave.mask = mask
  // Light from the top left, then the outline.
  const shine = new Graphics().ellipse(-R * 0.35, -R * 0.42, R * 0.38, R * 0.22).fill({ color: 0xffffff, alpha: 0.45 })
  const rim = new Graphics().circle(0, 0, R).stroke({ width: 2.2, color: OUTLINE })
  body.addChild(base, weave, mask, shine, rim)
  const trail = new Graphics()
  view.addChild(shadow, trail, body)
  return { view, shadow, body, weave, trail }
}
