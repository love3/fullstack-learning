<script setup lang="ts">
import { useTaskStore } from '../stores/tasks'
import { STATUS_LABELS, STATUS_ORDER, type TaskStatus } from '../types/task'

const store = useTaskStore()
const options: (TaskStatus | 'all')[] = ['all', ...STATUS_ORDER]
const label = (opt: TaskStatus | 'all') => (opt === 'all' ? 'All' : STATUS_LABELS[opt])
</script>

<template>
  <div class="filter" role="tablist" aria-label="Filter tasks by status">
    <button
      v-for="opt in options"
      :key="opt"
      role="tab"
      :aria-selected="store.filter === opt"
      :class="['chip', { active: store.filter === opt }]"
      @click="store.setFilter(opt)"
    >
      {{ label(opt) }}
    </button>
  </div>
</template>
