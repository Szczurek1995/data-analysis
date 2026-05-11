<template>
    <div
        ref="el" class="flex gap-3 overflow-x-auto select-none cursor-grab active:cursor-grabbing touch-pan-y scrollbar-hide"
        @pointerdown="onPointerDown" @pointermove="onPointerMove" @pointerup="onPointerUp" @pointercancel="onPointerUp"
        @pointerleave="onPointerLeave">
        <slot />
    </div>
</template>

<script setup lang="ts">
const el = ref<HTMLElement | null>(null)

const state = reactive({
    dragging: false,
    pointerId: 0,
    startX: 0,
    startScrollLeft: 0,
})

function onPointerDown(e: PointerEvent) {
    const target = el.value
    if (!target) return

    // tylko lewy przycisk myszy; touch/pen przechodzi
    if (e.pointerType === 'mouse' && e.button !== 0) return

    state.dragging = true
    state.pointerId = e.pointerId
    state.startX = e.clientX
    state.startScrollLeft = target.scrollLeft

    target.setPointerCapture(e.pointerId)
}

function onPointerMove(e: PointerEvent) {
    const target = el.value
    if (!target || !state.dragging || e.pointerId !== state.pointerId) return

    // zapobiega zaznaczaniu i "drag image"
    e.preventDefault()

    const dx = e.clientX - state.startX
    target.scrollLeft = state.startScrollLeft - dx
}

function onPointerUp(e: PointerEvent) {
    const target = el.value
    if (!target || e.pointerId !== state.pointerId) return

    state.dragging = false
    try {
        target.releasePointerCapture(e.pointerId)
    } catch {
        // Pointer capture may not exist (e.g. quick exit) — ignore
    }
}

function onPointerLeave() {
    // If the user is dragging and the cursor leaves the element,
    // pointer capture will still maintain drag; leave works mainly without capture.
    // We don't forcibly disable here.
}
</script>

<style scopped>
.scrollbar-hide {
    -ms-overflow-style: none;
    /* IE, Edge */
    scrollbar-width: none;
    /* Firefox */
}

.scrollbar-hide::-webkit-scrollbar {
    display: none;
}
</style>