/**
 * A crew code is short enough to read out over a call and to type from memory, which is how friends join a crew. The
 * alphabet leaves out every character lost when a code is spoken or squinted at: O and D against zero, I and L against
 * one, S against five, B against eight, Z against two. Ported from the Coliseum game's match codes.
 */

const CODE_ALPHABET = 'ACEFGHJKMNPQRTUVWXY34679' // the characters a code is drawn from
export const CREW_CODE_LENGTH = 4 // how many characters a code has

/**
 * Draws a fresh crew code. Nothing here checks whether it is taken: the write that claims it decides that, the only
 * place it can be decided without a race.
 * @param random Draws a number from 0 up to 1; Math.random unless told.
 */
export function createCrewCode(random: () => number = Math.random): string {
  let code = ''
  for (let i = 0; i < CREW_CODE_LENGTH; i++) {
    code += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)] ?? ''
  }
  return code
}

/**
 * Puts a typed code into the form crews are kept under, so a code typed in lower case, or with the spaces someone put
 * in to read it aloud, still finds the crew.
 * @param typed Whatever the player typed.
 */
export function normaliseCrewCode(typed: string): string {
  return typed.replace(/\s/gu, '').toUpperCase()
}

/**
 * Whether a code already through normaliseCrewCode is one this game could have drawn.
 * @param normalised The code.
 */
export function isCrewCode(normalised: string): boolean {
  return normalised.length === CREW_CODE_LENGTH && [...normalised].every((character) => CODE_ALPHABET.includes(character))
}
