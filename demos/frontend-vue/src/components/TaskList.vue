<script setup lang="ts">
import { useTaskStore } from '../stores/tasks'
import TaskItem from './TaskItem.vue'

const store = useTaskStore()
</script>

<template>
  <p v-if="store.loading" class="muted">Loading…</p>
  <p v-else-if="store.tasks.length === 0" class="muted">No tasks yet. Add one above!</p>
  <ul v-else class="task-list">
    <TaskItem v-for="task in store.tasks" :key="task.id" :task="task" />
  </ul>
</template>
