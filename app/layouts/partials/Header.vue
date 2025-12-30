<template>
    <header class="header pt-3 pb-3">
        <div class="container flex items-center">
            <ul class="flex gap-5 m-0 p-0" v-if="appStore.isAuth">
                <li class="m-0">
                    <NuxtLink to="/" class="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded">
                        Home
                    </NuxtLink>
                </li>
                <li class="m-0">
                    <NuxtLink to="/analysis"
                        class="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded">
                        Analizy
                    </NuxtLink>
                </li>
                <!-- <li class="m-0">
                    <NuxtLink to="/table"
                        class="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded">
                        Tabela z ostatniej analizy
                    </NuxtLink>
                </li> -->
            </ul>

            <button @click="logoutHandler()" v-if="appStore.isAuth" class="bg-red-500 hover:bg-red-700 text-white font-bold py-2 px-4 rounded ml-auto">
                Wyloguj
            </button>
        </div>
    </header>
</template>

<script setup lang="ts">
import { useAppStore } from '~/utils/stores/app';

const appStore = useAppStore();

const { logout } = useStrava();
const logoutHandler = () => {
    appStore.setIsAuth(false);
    logout();
};
</script>