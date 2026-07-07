<script setup lang="ts">
import { useTaskStore } from '../stores/tasks'
import { STATUS_ORDER, STATUS_LABELS, type Task, type TaskStatus } from '../types/task'

const props = defineProps<{ task: Task }>()
const store = useTaskStore()

function onStatusChange(e: Event) {
  const status = (e.target as HTMLSelectElement).value as TaskStatus
  store.updateTask(props.task.id, { status })
}
</script>

<template>
  <li :class="['task-item', `status-${task.status}`]">
    <div class="task-main">
      <span class="task-title">{{ task.title }}</span>
      <span v-if="task.description" class="task-desc">{{ task.description }}</span>
    </div>
    <div class="task-actions">
      <select :aria-label="`Status for ${task.title}`" :value="task.status" @change="onStatusChange">
        <option v-for="s in STATUS_ORDER" :key="s" :value="s">{{ STATUS_LABELS[s] }}</option>
      </select>
      <button class="danger" :aria-label="`Delete ${task.title}`" @click="store.deleteTask(task.id)">
        ✕
      </button>
    </div>
  </li>
</template>
