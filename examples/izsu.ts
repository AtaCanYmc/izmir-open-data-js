/**
 * İZSU Endpoint Örnekleri
 *
 * Su üretimi, baraj doluluk oranları, su analizi ve kesinti bilgileri.
 */

import { IzmirAPI } from "../src";

const api = new IzmirAPI();

async function main() {
    console.log("💧 İZSU Örnekleri\n");
    console.log("=".repeat(50));

    // ─────────────────────────────────────────────────────────────────
    // Baraj Doluluk Oranları
    // ─────────────────────────────────────────────────────────────────
    try {
        console.log("\n🏞️ Baraj Doluluk Oranları:");
        const durum = await api.izsu.getBarajSuDurumu();
        const barajlar = durum.data ?? [];

        console.log(`${durum.date} tarihinde ${barajlar.length} baraj izleniyor.\n`);

        [...barajlar]
            .sort((a, b) => b.occupancyRate - a.occupancyRate)
            .slice(0, 5)
            .forEach((baraj) => {
                const dolu = Math.min(10, Math.floor(baraj.occupancyRate / 10));
                console.log(`💧 ${baraj.damWellFacility.name}`);
                console.log(`   [${"█".repeat(dolu)}${"░".repeat(10 - dolu)}] ${baraj.occupancyRate.toFixed(1)}%`);
                console.log(`   Su seviyesi: ${baraj.waterLevel} m`);
                console.log();
            });
    } catch (error) {
        console.error("Baraj bilgileri alınamadı:", error);
    }

    // ─────────────────────────────────────────────────────────────────
    // Günlük Su Üretimi
    // ─────────────────────────────────────────────────────────────────
    try {
        console.log("\n📊 Günlük Su Üretimi:");
        const uretim = await api.izsu.getGunlukSuUretimi();

        console.log(`Üretim Tarihi: ${new Date(uretim.UretimTarihi).toLocaleDateString("tr-TR")}\n`);

        const toplamUretim = uretim.BarajKuyuUretimleri.reduce((t, b) => t + b.UretimMiktari, 0);
        console.log(`Toplam Üretim: ${toplamUretim.toLocaleString("tr-TR")} m³\n`);

        // Kaynak türüne göre grupla
        const kaynakGruplari = uretim.BarajKuyuUretimleri.reduce((acc, b) => {
            acc[b.TurAdi] = (acc[b.TurAdi] || 0) + b.UretimMiktari;
            return acc;
        }, {} as Record<string, number>);

        console.log("Kaynak türüne göre üretim:");
        Object.entries(kaynakGruplari).forEach(([tur, miktar]) => {
            const oran = ((miktar / toplamUretim) * 100).toFixed(1);
            console.log(`   ${tur}: ${miktar.toLocaleString("tr-TR")} m³ (%${oran})`);
        });
    } catch (error) {
        console.error("Günlük üretim bilgileri alınamadı:", error);
    }

    // ─────────────────────────────────────────────────────────────────
    // Su Üretimi Dağılımı (Aylık)
    // ─────────────────────────────────────────────────────────────────
    try {
        console.log("\n\n📅 Su Üretimi Dağılımı (Aylık):");
        const dagilim = await api.izsu.getSuUretimiDagilimi();

        // Son 6 ayı göster
        const sonAylar = dagilim.slice(-6);
        console.log("Son 6 ay üretim miktarları:\n");

        sonAylar.forEach((ay) => {
            const ayAdi = new Date(ay.Yil, ay.Ay - 1).toLocaleDateString("tr-TR", { month: "long", year: "numeric" });
            console.log(`   ${ayAdi}: ${ay.UretimMiktari.toLocaleString("tr-TR")} m³`);
        });
    } catch (error) {
        console.error("Su üretimi dağılımı alınamadı:", error);
    }

    // ─────────────────────────────────────────────────────────────────
    // Tesisler ve Su Kalitesi
    // ─────────────────────────────────────────────────────────────────
    try {
        console.log("\n\n🔬 Tesisler ve Su Kalitesi:");
        const tesisler = (await api.izsu.getBarajTesisleri()).data ?? [];
        console.log(`Toplam ${tesisler.length} tesis.`);

        const tesis = tesisler.find((t) => t.showAnalysisStatus);
        if (tesis) {
            const rapor = await api.izsu.getSuKaliteRaporu(tesis.id);
            console.log(`\n${tesis.name} (${rapor.analysisDate}):`);
            rapor.data?.slice(0, 5).forEach((olcum) => {
                console.log(`   ${olcum.waterQualityAnalysisParameter?.name}: ${olcum.treatedWater}`);
            });
        }
    } catch (error) {
        console.error("Su kalitesi raporu alınamadı:", error);
    }

    // ─────────────────────────────────────────────────────────────────
    // İZSU Şube ve Vezneler
    // ─────────────────────────────────────────────────────────────────
    try {
        console.log("\n\n🏢 İZSU Şubeleri:");
        const subeler = await api.izsu.getIzsuSubeList();

        console.log(`Toplam ${subeler.length} şube.\n`);
        subeler.slice(0, 3).forEach((sube) => {
            console.log(`📍 ${sube.SubeAdi}`);
            console.log(`   Adres: ${sube.SubeAdresi}`);
            console.log(`   Tel: ${sube.SubeTelefon}`);
            console.log();
        });

        console.log("\n💳 İZSU Vezneleri:");
        const vezneler = await api.izsu.getIzsuVezneList();
        console.log(`Toplam ${vezneler.length} vezne noktası.`);
    } catch (error) {
        console.error("Şube/vezne bilgileri alınamadı:", error);
    }
}

main().catch(console.error);

