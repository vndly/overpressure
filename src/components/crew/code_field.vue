<!-- A crew code typed into a small phosphor screen, one cell per character: the field takes the keys, the cells show
     them, and the cell the next character goes in blinks while the field has the keyboard -->
<script setup lang="ts">
import {computed, ref} from 'vue'
import {vWorn} from '@/components/rooms/part_paint'
import {CREW_CODE_LENGTH, normaliseCrewCode} from '@/net/crew_codes'

defineProps<{
  label: string // read out as the field's name
}>()

const code = defineModel<string>({
  required: true,
}) // the code as typed, normalised: no spaces, upper case, at most a code's length

const focused = ref(false) // whether the field has the keyboard

/** Each cell's character, empty while not typed yet */
const cells = computed(() => Array.from({
  length: CREW_CODE_LENGTH,
}, (_, i) => code.value[i] ?? ''))

/** The cell the next character goes in, while the field has the keyboard and room for one; -1 otherwise */
const caret = computed(() => (focused.value && code.value.length < CREW_CODE_LENGTH ? code.value.length : -1))

/**
 * Keeps what was typed in a code's form, and puts it back in the field, so a lower-case letter or a space never shows.
 * @param event The field's input.
 */
function onInput(event: Event): void {
  const field = event.target as HTMLInputElement
  const typed = normaliseCrewCode(field.value).slice(0, CREW_CODE_LENGTH)
  field.value = typed
  code.value = typed
}
</script>

<template>
  <span v-worn:glass="'code-field'" class="code-field" :class="{'is-focused': focused}">
    <input
      class="code-field-input"
      type="text"
      name="crew-code"
      :value="code"
      :aria-label="label"
      autocomplete="off"
      autocapitalize="characters"
      spellcheck="false"
      enterkeyhint="go"
      @input="onInput"
      @focus="focused = true"
      @blur="focused = false"
    >
    <span
      v-for="(character, i) in cells"
      :key="i"
      class="code-field-cell"
      :class="{'is-caret': i === caret}"
      aria-hidden="true"
    >{{ character }}</span>
  </span>
</template>

<style scoped>
/* A small phosphor screen in a bakelite bezel; the brass rim shows it has the keyboard */
.code-field {
  position: relative;
  display: inline-flex;
  gap: 0.375rem;
  padding: 0.375rem 0.625rem;
  border: 0.1875rem solid var(--color-bakelite);
  border-radius: 0.375rem;
  background-color: var(--color-scope);
  box-shadow: inset 0 0 0.625rem var(--color-screen-inset);
}

.code-field.is-focused {
  border-color: var(--color-brass);
}

/* The field itself lies over the cells, unseen, so a click or tap anywhere on the screen puts the keyboard there */
.code-field-input {
  position: absolute;
  inset: 0;
  width: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  color: transparent;
  caret-color: transparent;
  font-size: 1rem; /* at least 16px, so phones don't zoom in on it */
  opacity: 0;
  cursor: text;
}

.code-field-cell {
  display: grid;
  place-items: center;
  width: 1.625rem;
  height: 2.25rem;
  border-bottom: 0.125rem solid var(--color-phosphor-unlit);
  color: var(--color-phosphor);
  font-family: var(--font-screen);
  font-size: 2.125rem;
  line-height: 1;
  text-shadow: 0 0 0.375rem var(--color-phosphor-glow);
}

/* The cell the next character goes in: its underline blinks like a terminal's cursor */
.code-field-cell.is-caret {
  border-bottom-color: var(--color-phosphor);
  animation: code-field-caret 1s steps(1) infinite;
}

@keyframes code-field-caret {
  50% {
    border-bottom-color: var(--color-phosphor-unlit);
  }
}
</style>
