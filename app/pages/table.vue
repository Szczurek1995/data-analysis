<template>
    <div class="container pb-10 mt-10">
        <table class="min-w-full bg-white border border-gray-300">
            <thead class="bg-gray-100">
                <tr>
                    <th class="px-4 py-2 text-left border-b">Dzień</th>
                    <th class="px-4 py-2 text-left border-b">Data</th>
                    <th class="px-4 py-2 text-left border-b">Rodzaj Treningu</th>
                    <th class="px-4 py-2 text-left border-b">Dystans / Czas</th>
                    <th class="px-4 py-2 text-left border-b">Intensywność / Uwagi</th>
                </tr>
            </thead>
            <tbody class="bg-white">
                <tr>
                    <td class="px-4 py-2 text-left border-b">Pon.</td>
                    <td class="px-4 py-2 text-left border-b">08.12.2025</td>
                    <td class="px-4 py-2 text-left border-b"><strong>Bieg</strong> (analizowany)</td>
                    <td class="px-4 py-2 text-left border-b">8.01 km / 00:45:50</td>
                    <td class="px-4 py-2 text-left border-b">Bardzo intensywny. Zakończony już.</td>
                </tr>
                <tr>
                    <td class="px-4 py-2 text-left border-b">Wt.</td>
                    <td class="px-4 py-2 text-left border-b">09.12.2025</td>
                    <td class="px-4 py-2 text-left border-b"><strong>ODPOCZYNEK</strong></td>
                    <td class="px-4 py-2 text-left border-b">---</td>
                    <td class="px-4 py-2 text-left border-b">Ważny dzień regeneracji po wczorajszym ciężkim biegu.</td>
                </tr>
                <tr>
                    <td class="px-4 py-2 text-left border-b">Śr.</td>
                    <td class="px-4 py-2 text-left border-b">10.12.2025</td>
                    <td class="px-4 py-2 text-left border-b"><strong>Bieg Interwałowy (Tapering)</strong></td>
                    <td class="px-4 py-2 text-left border-b">ok. 7-8 km</td>
                    <td class="px-4 py-2 text-left border-b">
                        <strong>Rozgrzewka:</strong> 2 km bardzo luźnego truchtu (Strefa 2 HR).<br>
                        <strong>Główne:</strong> 4-5x (600m w tempie 10K / 400m truchtu regeneracyjnego).<br>
                        <strong>Schłodzenie:</strong> 1.5-2 km truchtu. Cel: utrzymać szybkość.
                    </td>
                </tr>
                <tr>
                    <td class="px-4 py-2 text-left border-b">Czw.</td>
                    <td class="px-4 py-2 text-left border-b">11.12.2025</td>
                    <td class="px-4 py-2 text-left border-b"><strong>Aktywna Regeneracja / Lekki Trening Siłowy</strong>
                    </td>
                    <td class="px-4 py-2 text-left border-b">30-45 min</td>
                    <td class="px-4 py-2 text-left border-b">Lekki spacer, rower stacjonarny lub bardzo lekki trening
                        siłowy (bez dużych ciężarów, skupienie
                        na technice i mobilności). Unikaj piłki nożnej.</td>
                </tr>
                <tr>
                    <td class="px-4 py-2 text-left border-b">Pt.</td>
                    <td class="px-4 py-2 text-left border-b">12.12.2025</td>
                    <td class="px-4 py-2 text-left border-b"><strong>Bieg Łatwy (Tapering)</strong></td>
                    <td class="px-4 py-2 text-left border-b">5 km</td>
                    <td class="px-4 py-2 text-left border-b">Trucht w Strefie 2 HR (6:00-6:30 min/km). Bardzo swobodnie,
                        rozmownie.</td>
                </tr>
                <tr>
                    <td class="px-4 py-2 text-left border-b">Sob.</td>
                    <td class="px-4 py-2 text-left border-b">13.12.2025</td>
                    <td class="px-4 py-2 text-left border-b"><strong>ODPOCZYNEK</strong></td>
                    <td class="px-4 py-2 text-left border-b">---</td>
                    <td class="px-4 py-2 text-left border-b">Pełna regeneracja.</td>
                </tr>
                <tr>
                    <td class="px-4 py-2 text-left border-b">Niedz.</td>
                    <td class="px-4 py-2 text-left border-b">14.12.2025</td>
                    <td class="px-4 py-2 text-left border-b"><strong>Bieg Długi (zmniejszony)</strong></td>
                    <td class="px-4 py-2 text-left border-b">9 km</td>
                    <td class="px-4 py-2 text-left border-b">Stałe, umiarkowane tempo (Strefa 2/3 HR, ok. 5:45-6:00
                        min/km). To będzie Twój ostatni dłuższy
                        bieg przed zawodami.</td>
                </tr>
                <tr>
                    <td class="px-4 py-2 text-left border-b">Pon.</td>
                    <td class="px-4 py-2 text-left border-b">15.12.2025</td>
                    <td class="px-4 py-2 text-left border-b"><strong>ODPOCZYNEK</strong></td>
                    <td class="px-4 py-2 text-left border-b">---</td>
                    <td class="px-4 py-2 text-left border-b"></td>
                </tr>
                <tr>
                    <td class="px-4 py-2 text-left border-b">Wt.</td>
                    <td class="px-4 py-2 text-left border-b">16.12.2025</td>
                    <td class="px-4 py-2 text-left border-b"><strong>Bieg z Przebieżkami (Tapering)</strong></td>
                    <td class="px-4 py-2 text-left border-b">ok. 5 km</td>
                    <td class="px-4 py-2 text-left border-b">
                        <strong>Rozgrzewka:</strong> 2 km truchtu.<br>
                        <strong>Główne:</strong> 6-8x (100m przyspieszenia (80-90% maks. szybkości) / 100m
                        marszu/truchtu).<br>
                        <strong>Schłodzenie:</strong> 1.5-2 km truchtu. Cel: zachować elastyczność i szybkość.
                    </td>
                </tr>
                <tr>
                    <td class="px-4 py-2 text-left border-b">Śr.</td>
                    <td class="px-4 py-2 text-left border-b">17.12.2025</td>
                    <td class="px-4 py-2 text-left border-b"><strong>Aktywna Regeneracja</strong></td>
                    <td class="px-4 py-2 text-left border-b">30 min</td>
                    <td class="px-4 py-2 text-left border-b">Lekki spacer, joga, rozciąganie.</td>
                </tr>
                <tr>
                    <td class="px-4 py-2 text-left border-b">Czw.</td>
                    <td class="px-4 py-2 text-left border-b">18.12.2025</td>
                    <td class="px-4 py-2 text-left border-b"><strong>Bieg Łatwy (Tapering)</strong></td>
                    <td class="px-4 py-2 text-left border-b">4 km</td>
                    <td class="px-4 py-2 text-left border-b">Bardzo wolny trucht (Strefa 2 HR). Odpoczynek dla nóg.</td>
                </tr>
                <tr>
                    <td class="px-4 py-2 text-left border-b">Pt.</td>
                    <td class="px-4 py-2 text-left border-b">19.12.2025</td>
                    <td class="px-4 py-2 text-left border-b"><strong>ODPOCZYNEK</strong></td>
                    <td class="px-4 py-2 text-left border-b">---</td>
                    <td class="px-4 py-2 text-left border-b"></td>
                </tr>
                <tr>
                    <td class="px-4 py-2 text-left border-b">Sob.</td>
                    <td class="px-4 py-2 text-left border-b">20.12.2025</td>
                    <td class="px-4 py-2 text-left border-b"><strong>Bieg Akcentowy (Tapering)</strong></td>
                    <td class="px-4 py-2 text-left border-b">ok. 4-5 km</td>
                    <td class="px-4 py-2 text-left border-b">
                        <strong>Rozgrzewka:</strong> 2 km truchtu.<br>
                        <strong>Główne:</strong> 2-3x (1 km w tempie docelowym 10K (4:50-5:00) / 500m truchtu).<br>
                        <strong>Schłodzenie:</strong> 1 km truchtu. Bardzo krótko i konkretnie.
                    </td>
                </tr>
                <tr>
                    <td class="px-4 py-2 text-left border-b">Niedz.</td>
                    <td class="px-4 py-2 text-left border-b">21.12.2025</td>
                    <td class="px-4 py-2 text-left border-b"><strong>ODPOCZYNEK</strong></td>
                    <td class="px-4 py-2 text-left border-b">---</td>
                    <td class="px-4 py-2 text-left border-b">Pełna regeneracja.</td>
                </tr>
                <tr>
                    <td class="px-4 py-2 text-left border-b">Pon.</td>
                    <td class="px-4 py-2 text-left border-b">22.12.2025</td>
                    <td class="px-4 py-2 text-left border-b"><strong>ODPOCZYNEK</strong></td>
                    <td class="px-4 py-2 text-left border-b">---</td>
                    <td class="px-4 py-2 text-left border-b"></td>
                </tr>
                <tr>
                    <td class="px-4 py-2 text-left border-b">Wt.</td>
                    <td class="px-4 py-2 text-left border-b">23.12.2025</td>
                    <td class="px-4 py-2 text-left border-b"><strong>Bieg "rozruchowy"</strong></td>
                    <td class="px-4 py-2 text-left border-b">2-3 km</td>
                    <td class="px-4 py-2 text-left border-b">Bardzo lekki trucht. Włącz 4 krótkie (50m) przyspieszenia
                        (submaksymalne), aby rozbudzić nogi.
                    </td>
                </tr>
                <tr>
                    <td class="px-4 py-2 text-left border-b">Śr.</td>
                    <td class="px-4 py-2 text-left border-b">24.12.2025</td>
                    <td class="px-4 py-2 text-left border-b"><strong>ODPOCZYNEK / Lekki spacer</strong></td>
                    <td class="px-4 py-2 text-left border-b">---</td>
                    <td class="px-4 py-2 text-left border-b">Skup się na odpoczynku i przygotowaniach do świąt.</td>
                </tr>
                <tr>
                    <td class="px-4 py-2 text-left border-b">Czw.</td>
                    <td class="px-4 py-2 text-left border-b">25.12.2025</td>
                    <td class="px-4 py-2 text-left border-b"><strong>ODPOCZYNEK (Boże Narodzenie)</strong></td>
                    <td class="px-4 py-2 text-left border-b">---</td>
                    <td class="px-4 py-2 text-left border-b"></td>
                </tr>
                <tr>
                    <td class="px-4 py-2 text-left border-b">Pt.</td>
                    <td class="px-4 py-2 text-left border-b">26.12.2025</td>
                    <td class="px-4 py-2 text-left border-b"><strong>Bieg "przedstartowy"</strong></td>
                    <td class="px-4 py-2 text-left border-b">2 km</td>
                    <td class="px-4 py-2 text-left border-b">Bardzo lekki trucht + 2 krótkie (50m) przyspieszenia. Celem
                        jest tylko pobudzenie mięśni.</td>
                </tr>
                <tr>
                    <td class="px-4 py-2 text-left border-b">Sob.</td>
                    <td class="px-4 py-2 text-left border-b">27.12.2025</td>
                    <td class="px-4 py-2 text-left border-b"><strong>ODPOCZYNEK</strong></td>
                    <td class="px-4 py-2 text-left border-b">---</td>
                    <td class="px-4 py-2 text-left border-b">Dzień przed startem. Maksymalny odpoczynek. Wizualizacja
                        biegu.</td>
                </tr>
                <tr>
                    <td class="px-4 py-2 text-left border-b">Niedz.</td>
                    <td class="px-4 py-2 text-left border-b">28.12.2025</td>
                    <td class="px-4 py-2 text-left border-b"><strong>ZAWODY! Bieg na 10 km</strong></td>
                    <td class="px-4 py-2 text-left border-b">10 km</td>
                    <td class="px-4 py-2 text-left border-b"><strong>Powodzenia!</strong></td>
                </tr>
            </tbody>
        </table>

    </div>
</template>

<script setup>
definePageMeta({
    layout: 'default'
})
</script>
