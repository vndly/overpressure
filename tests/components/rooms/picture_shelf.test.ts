import {describe, it, expect, vi, afterEach} from 'vitest'
import {freePieces, PictureShelf, type Piece} from '@/components/rooms/picture_shelf'

/**
 * A picture of one piece at an address.
 * @param url The piece's address.
 */
function onePiece(url: string): Promise<Piece[] | null> {
  return Promise.resolve([
    {
      url: url,
      x: 0,
      y: 0,
      width: 10,
      height: 8,
    },
  ])
}

/**
 * Counts the addresses freed.
 */
function watchFreeing(): string[] {
  const freed: string[] = []
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation((url: string) => {
    freed.push(url)
  })
  return freed
}

/**
 * Lets the pictures let go of be freed.
 */
async function settle(): Promise<void> {
  await new Promise((resolve) => {
    setTimeout(resolve, 0)
  })
}

describe('PictureShelf', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('hold', () => {
    it('should paint a picture once and hand it to every hold, as background layers', async () => {
      const shelf = new PictureShelf(2)
      const paint = vi.fn(() => onePiece('blob:shelf/1'))

      const first = await shelf.hold('wall', paint)
      const second = await shelf.hold('wall', paint)

      expect(paint).toHaveBeenCalledOnce()
      expect(first.layers).toBe('url("blob:shelf/1") 0px 0px / 10px 8px no-repeat')
      expect(second.layers).toBe(first.layers)
    })

    it('should give no layers where the picture couldn\'t be painted, and paint it again next time', async () => {
      const shelf = new PictureShelf(2)
      const paint = vi.fn(() => Promise.resolve(null))

      const hold = await shelf.hold('wall', paint)
      await shelf.hold('wall', paint)

      expect(hold.layers).toBeNull()
      expect(paint).toHaveBeenCalledTimes(2)
    })

    it('should free the pictures let go of longest ago past its limit, never one still held', async () => {
      const freed = watchFreeing()
      const shelf = new PictureShelf(2)

      // Held first, so it is the oldest in line while the others are let go
      const held = await shelf.hold('held', () => onePiece('blob:shelf/held'))
      const old = await shelf.hold('old', () => onePiece('blob:shelf/old'))
      old.release()
      const recent = await shelf.hold('recent', () => onePiece('blob:shelf/recent'))
      recent.release()
      await settle()

      expect(freed).toEqual(['blob:shelf/old'])
      held.release()
      await settle()
      expect(freed).toEqual(['blob:shelf/old'])
    })

    it('should tell a painting it is wanted while any hold waiting for it still wants it', async () => {
      const shelf = new PictureShelf(2)
      let finish: (pieces: Piece[] | null) => void = () => undefined
      let stillWanted: () => boolean = () => true
      const paint = (wanted: () => boolean): Promise<Piece[] | null> => {
        stillWanted = wanted
        return new Promise((resolve) => {
          finish = resolve
        })
      }
      let firstWants = true
      let secondWants = true

      const first = shelf.hold('wall', paint, () => firstWants)
      expect(stillWanted()).toBe(true)
      firstWants = false
      expect(stillWanted()).toBe(false)
      const second = shelf.hold('wall', paint, () => secondWants)
      expect(stillWanted()).toBe(true)
      secondWants = false
      expect(stillWanted()).toBe(false)

      finish(null)
      expect((await first).layers).toBeNull()
      expect((await second).layers).toBeNull()
    })

    it('should count a release once, however often it is called', async () => {
      const freed = watchFreeing()
      const shelf = new PictureShelf(0)

      const first = await shelf.hold('wall', () => onePiece('blob:shelf/1'))
      const second = await shelf.hold('wall', () => onePiece('blob:shelf/1'))
      first.release()
      first.release()
      await settle()

      expect(freed).toEqual([])
      second.release()
      await settle()
      expect(freed).toEqual(['blob:shelf/1'])
    })
  })

  describe('freePieces', () => {
    it('should free every piece\'s address, and nothing for no pieces', async () => {
      const freed = watchFreeing()

      freePieces(await onePiece('blob:shelf/9'))
      freePieces(null)

      expect(freed).toEqual(['blob:shelf/9'])
    })
  })
})
