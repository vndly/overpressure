<!-- The player's name, engraved on a black plate between two brass screws, and the button that keeps it -->
<script setup lang="ts">
import {computed, onMounted, ref, useId, useTemplateRef} from 'vue'
import {cleanPlayerName, PLAYER_NAME_MAX_LENGTH} from '@/settings/player_name'

const props = withDefaults(defineProps<{
  label: string // names the field, such as a question
  submitLabel: string // what the button that keeps the name says
  initialName?: string // what the field holds at first
}>(), {
  initialName: '',
})

const emit = defineEmits<{
  save: [name: string] // a name to keep, already trimmed and within the limit
}>()

const inputId = useId() // ties the label and the note to the field
const noteId = useId()
const input = useTemplateRef<HTMLInputElement>('input')
const draft = ref(props.initialName) // the name as typed so far

/** The name as it would be kept, or null while the field holds nothing but spaces */
const cleaned = computed(() => cleanPlayerName(draft.value))

/**
 * Hands on the typed name, unless there is none.
 */
function submit(): void {
  if (cleaned.value !== null) {
    emit('save', cleaned.value)
  }
}

// The keyboard goes straight to the field; a name already there is selected, so typing replaces it. Selecting
// alone doesn't move the keyboard, so the field takes focus first
onMounted(() => {
  input.value?.focus()
  input.value?.select()
})
</script>

<template>
  <form class="name-form" novalidate @submit.prevent="submit">
    <label class="name-form-label" :for="inputId">{{ label }}</label>
    <span class="name-form-plate">
      <input
        :id="inputId"
        ref="input"
        v-model="draft"
        class="name-form-input"
        type="text"
        name="player-name"
        :maxlength="PLAYER_NAME_MAX_LENGTH"
        autocomplete="nickname"
        autocapitalize="words"
        spellcheck="false"
        enterkeyhint="done"
        :aria-describedby="cleaned === null ? noteId : undefined"
      >
    </span>
    <p v-if="cleaned === null" :id="noteId" class="name-form-note">Type a name first</p>
    <div class="name-form-actions">
      <button type="submit" class="push-button" :disabled="cleaned === null">{{ submitLabel }}</button>
      <slot />
    </div>
  </form>
</template>

<style scoped>
/* --name-form-align (start or center), set by the screen around it, lines up everything in the form */
.name-form {
  display: grid;
  justify-items: var(--name-form-align, start);
  gap: 0.75rem;
}

.name-form-label {
  font-family: var(--font-label);
  font-size: 1.125rem;
  letter-spacing: 0.02em;
}

/* A traffolyte plate screwed to the panel: the name is cut into it as it is typed */
.name-form-plate {
  position: relative;
  display: block;
  width: min(22rem, 100%);
  padding: 0.375rem 2rem;
  border: 1px solid var(--color-panel-shadow);
  border-radius: 0.25rem;
  background: var(--color-plate);
  box-shadow: inset 0 0.125rem 0.375rem var(--color-shadow), 0 1px 0 var(--color-panel-highlight);
}

/* A slotted brass screw at each end */
.name-form-plate::before,
.name-form-plate::after {
  content: '';
  position: absolute;
  top: 50%;
  width: 0.75rem;
  height: 0.75rem;
  margin-top: -0.375rem;
  border: 1px solid var(--color-brass-dark);
  border-radius: 50%;
  background: linear-gradient(135deg, transparent 42%, var(--color-brass-dark) 42% 58%, transparent 58%), var(--color-brass);
}

.name-form-plate::before {
  left: 0.625rem;
}

.name-form-plate::after {
  right: 0.625rem;
}

.name-form-input {
  display: block;
  width: 100%;
  padding: 0.125rem 0;
  border: 0;
  border-radius: 0.125rem;
  background: transparent;
  color: var(--color-engraving);
  font-family: var(--font-label);
  font-size: 1.5rem;
  line-height: 1.3;
  letter-spacing: 0.06em;
  text-align: center;
  caret-color: var(--color-lamp);
}

/* The light ring stays on the black plate, whatever the plate is set on */
.name-form-input:focus-visible {
  outline: 0.125rem solid var(--color-engraving);
  outline-offset: 0.125rem;
}

.name-form-note {
  font-family: var(--font-label);
  font-size: 0.875rem;
  line-height: 1.3;
}

.name-form-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: var(--name-form-align, start);
  gap: 0.75rem;
  margin-top: 0.25rem;
}
</style>
