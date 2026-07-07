<script setup lang="ts">
import { ref } from 'vue'
import { useTaskStore } from '../stores/tasks'

const store = useTaskStore()
const title = ref('')
const description = ref('')
const submitting = ref(false)

async function submit() {
  if (!title.value.trim()) return
  submitting.value = true
  try {
    await store.addTask({ title: title.value.trim(), description: description.value.trim() })
    title.value = ''
    description.value = ''
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <form class="task-form" @submit.prevent="submit">
    <input v-model="title" aria-label="Task title" placeholder="What needs to be done?" />
    <input v-model="description" aria-label="Task description" placeholder="Description (optional)" />
    <button type="submit" :disabled="submitting || !title.trim()">
      {{ submitting ? 'Adding…' : 'Add Task' }}
    </button>
  </form>
</template>
