/**
 * Painted pictures kept for as long as something shows them, and for a while after, so walking back into a room
 * doesn't paint them again. Each picture is cut into pieces laid edge to edge, each at a blob: address that is freed
 * once the picture is let go and no longer kept.
 */

/** One piece of a picture, laid edge to edge with the others */
export interface Piece {
  url: string // the piece's blob: address
  x: number // its left side on the picture, in CSS pixels
  y: number // its top
  width: number
  height: number
}

/** A hold on a kept picture: the picture stays while it is held */
export interface WearHold {
  layers: string | null // the picture's pieces as background layers, or null where the browser can't paint
  pieces: Piece[] | null // the picture's pieces, or null where the browser can't paint
  release: () => void // lets go of the picture once it is no longer shown
}

/** A picture kept while something shows it and for a while after */
interface KeptPicture {
  pieces: Promise<Piece[] | null> // the picture's pieces, once painted; null where the browser can't paint, or it was given up
  users: number // holds on it now
  wants: (() => boolean)[] // whether each hold taken on it still wants it, asked while it is painted
}

const QUIET_FRAMES = 2 // frames with nothing painting or asked for after which the painting is done

let underWay = 0 // pictures being painted
let quietFrames = QUIET_FRAMES // frames gone by since the last picture was painted, with none asked for since
let quietCount = 0 // numbers each count of the quiet frames: an older count, overtaken, stops
let doneWaits: (() => void)[] = [] // what waits for the painting to be done

/**
 * Counts the quiet frames afresh from the next frame, overtaking any count under way: a count whose frame never
 * came, as when the frames are stopped, can't hold the painting back from being done.
 */
function countQuietFrames(): void {
  const count = ++quietCount
  requestAnimationFrame(() => {
    countQuietFrame(count)
  })
}

/**
 * Counts a quiet frame, one a frame, until the painting is done, then lets go whatever waited for it; stops while a
 * picture is being painted, as its end counts afresh.
 * @param count Which count this is.
 */
function countQuietFrame(count: number): void {
  if (count !== quietCount || underWay > 0) {
    return
  }
  quietFrames++
  if (quietFrames < QUIET_FRAMES) {
    requestAnimationFrame(() => {
      countQuietFrame(count)
    })
    return
  }
  const waits = doneWaits
  doneWaits = []
  for (const wait of waits) {
    wait()
  }
}

/**
 * Counts a picture as being painted until its painting ends, however it ends.
 * @param painting The painting.
 */
export function countPainting<T>(painting: Promise<T>): Promise<T> {
  underWay++
  quietFrames = 0
  const ended = (): void => {
    underWay--
    quietFrames = 0
    countQuietFrames()
  }
  void painting.then(ended, ended)
  return painting
}

/**
 * Resolves once no picture is being painted and none has been asked for for two frames: what the rooms on screen
 * asked for is painted. At once when nothing has been painted lately.
 */
export function whenPaintingDone(): Promise<void> {
  if (underWay === 0 && quietFrames >= QUIET_FRAMES) {
    return Promise.resolve()
  }
  const done = new Promise<void>((resolve) => {
    doneWaits.push(resolve)
  })
  if (underWay === 0) {
    countQuietFrames()
  }
  return done
}

/**
 * Frees the pieces of a picture.
 * @param pieces The pieces, or null when there are none.
 */
export function freePieces(pieces: Piece[] | null): void {
  for (const piece of pieces ?? []) {
    URL.revokeObjectURL(piece.url)
  }
}

/**
 * Pictures kept by what they show, painting each only when it isn't kept; past a number of pictures nothing holds,
 * the least recently shown are freed.
 */
export class PictureShelf {
  private readonly pictures = new Map<string, KeptPicture>() // by what they show, the least recently used first
  private readonly kept: number // pictures kept once nothing holds them

  /**
   * Starts an empty shelf.
   * @param kept How many pictures it keeps once nothing holds them.
   */
  constructor(kept: number) {
    this.kept = kept
  }

  /**
   * Holds the picture for a key, painting it unless it is kept from before.
   * @param key Names what the picture shows, its size included.
   * @param paint Paints the picture, when it isn't kept; it may give up, with null, once no hold taken on it still
   * wants it.
   * @param wanted Whether this hold still wants the picture: one overtaken by a newer one no longer does.
   */
  async hold(key: string, paint: (wanted: () => boolean) => Promise<Piece[] | null>, wanted: () => boolean = () => true): Promise<WearHold> {
    let kept = this.pictures.get(key)
    if (kept === undefined) {
      const wants: (() => boolean)[] = []
      kept = {
        pieces: countPainting(paint(() => wants.some((want) => want()))),
        users: 0,
        wants: wants,
      }
    } else {
      // Back to the end of the line: the most recently taken or shown are freed last
      this.pictures.delete(key)
    }
    this.pictures.set(key, kept)
    kept.users++
    kept.wants.push(wanted)
    const held = kept
    const pieces = await held.pieces
    held.wants.splice(held.wants.indexOf(wanted), 1)
    if (pieces === null && this.pictures.get(key) === held) {
      // Where it couldn't be painted, a later hold tries again
      this.pictures.delete(key)
    }
    let released = false
    return {
      layers: pieces === null ? null : pieces.map((piece) => `url("${piece.url}") ${piece.x}px ${piece.y}px / ${piece.width}px ${piece.height}px no-repeat`).join(', '),
      pieces: pieces,
      release: () => {
        if (!released) {
          released = true
          held.users--
          // Shown until now, so back to the end of the line: freed after the pictures shown less recently
          if (this.pictures.get(key) === held) {
            this.pictures.delete(key)
            this.pictures.set(key, held)
          }
          this.freeUnused()
        }
      },
    }
  }

  /**
   * Frees the least recently used pictures nothing holds, until no more than the shelf keeps are left.
   */
  private freeUnused(): void {
    let excess = this.pictures.size - this.kept
    for (const [
      key,
      kept,
    ] of this.pictures) {
      if (excess <= 0) {
        return
      }
      if (kept.users === 0) {
        this.pictures.delete(key)
        excess--
        void kept.pieces.then(freePieces)
      }
    }
  }
}
