<script setup lang="ts">

</script>

<template>
  <div class="flex justify-center w-full">
    <div class="page w-full max-w-[1320px] px-3 sm:px-6">
      <slot></slot>
    </div>
  </div>
</template>

<style scoped lang="scss">
.page {
  min-height: calc(100vh - 1.2rem);
  margin-top: 1.2rem;
}


@media (max-width: 768px) {
  .page {
    width: 100vw !important;
    margin-top: 1.25rem;
    min-height: calc(100vh - 0.5rem);
    padding: 0 0.5rem;
    box-sizing: border-box;
  }
}

// 超小屏幕适配
@media (max-width: 480px) {
  .page {
    margin-top: 1rem;
    min-height: calc(100vh - 0.3rem);
    padding: 0 0.3rem;
  }
}
</style>
