// Bundled product photos have transparent cut-outs; uploaded images are used as they are.
export function cutout(url: string | null) {
  return url?.replace(/^\/images\/products\/((tee|overshirt|panjabi|linen-shirt)-(front|back))\.png$/, '/images/cutouts/$1.webp') || '/placeholder.svg'
}
