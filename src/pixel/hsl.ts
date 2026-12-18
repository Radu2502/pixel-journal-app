/**
 * The colour mixer's arithmetic: three slider positions in, one hex out.
 *
 * HSL is the form she chooses in, and it is stored nowhere. The source of truth
 * stays a lowercase `#rrggbb` — the day's palette holds hexes, a drawing holds
 * indices into it, and pasting matches those hexes as strings, so a colour that
 * arrived from a slider has to be indistinguishable from one that was in the
 * build's list all along.
 *
 * The units are the ones CSS uses: hue in degrees, saturation and lightness in
 * percent. Deliberately, and not for familiarity — the gradients under the three
 * sliders are painted by CSS from these same numbers, so the swatch under her
 * cursor and the colour this function returns cannot come apart.
 *
 * Rounding to a byte is many-to-one: neighbouring slider positions can answer
 * the same hex, and at zero or full lightness the other two sliders say nothing
 * at all. That is the accepted behaviour, not a defect to round away.
 *
 * No React and no I/O, like everything else in this module.
 */
export function hslToHex(h: number, s: number, l: number): string {
  // The wheel closes: 360 degrees is 0 degrees, so the hue slider can run to its
  // own end without the last step falling off the far side of the segments below.
  const hue = ((h % 360) + 360) % 360
  const saturation = s / 100
  const lightness = l / 100

  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation
  const second = chroma * (1 - Math.abs(((hue / 60) % 2) - 1))
  const base = lightness - chroma / 2

  const [r, g, b] =
    hue < 60
      ? [chroma, second, 0]
      : hue < 120
        ? [second, chroma, 0]
        : hue < 180
          ? [0, chroma, second]
          : hue < 240
            ? [0, second, chroma]
            : hue < 300
              ? [second, 0, chroma]
              : [chroma, 0, second]

  return '#' + [r, g, b].map((channel) => byte(channel + base)).join('')
}

/**
 * One channel as two lowercase hex digits.
 *
 * `Math.round` and not `Math.floor`: mid grey is 127.5 per channel, and a
 * browser painting `hsl(0 0% 50%)` answers 128. Flooring would put the preview
 * square one step off the gradient drawn beside it from the same numbers.
 */
function byte(channel: number): string {
  return Math.round(channel * 255)
    .toString(16)
    .padStart(2, '0')
}
