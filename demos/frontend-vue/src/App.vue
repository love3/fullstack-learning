<script setup lang="ts">
import { onMounted } from 'vue'
import { useTaskStore } from './stores/tasks'
import TaskForm from './components/TaskForm.vue'
import StatusFilter from './components/StatusFilter.vue'
import TaskList from './components/TaskList.vue'

const store = useTaskStore()
onMounted(() => store.init())
</script>

<template>
  <div class="app">
    <header class="app-header">
      <h1>Task Manager <span class="badge">Vue</span></h1>
      <p class="subtitle">Layered-architecture demo · components → store → service → API</p>
      <div v-if="store.mode === 'offline'" class="banner" role="status">
        Demo mode: no backend detected — data is stored in your browser (localStorage).
        Run the Python API locally to enable the real backend.
      </div>
    </header>

    <main>
      <TaskForm />
      <StatusFilter />
      <p v-if="store.error" class="error">Error: {{ store.error }}</p>
      <TaskList />
    </main>

    <footer class="app-footer">
      <a href="../">← Back to demos</a>
      <span>{{ store.mode === 'api' ? 'Connected to API' : 'Offline demo' }}</span>
    </footer>
  </div>
</template>
