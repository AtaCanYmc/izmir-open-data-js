export function formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
    if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
        return false;
    }
    if (month < 1 || month > 12 || day < 1 || day > 31) {
        return false;
    }
    const candidate = new Date(Date.UTC(year, month - 1, day));
    return (
        candidate.getUTCFullYear() === year && candidate.getUTCMonth() === month - 1 && candidate.getUTCDate() === day
    );
}

/**
 * Farklı belediye API tarih formatlarını (Date, ISO-8601, YYYY-MM-DD, DD.MM.YYYY, DD/MM/YYYY, epoch ms)
 * standart ISO tarih dizgesine (YYYY-MM-DD) dönüştürür. Geçersiz girişler için null döndürür.
 */
export function normalizeDate(value: Date | string | number | null | undefined): string | null {
    if (value === null || value === undefined) {
        return null;
    }

    if (value instanceof Date) {
        if (Number.isNaN(value.getTime())) {
            return null;
        }
        return value.toISOString().slice(0, 10);
    }

    if (typeof value === "number") {
        if (!Number.isFinite(value)) {
            return null;
        }
        const parsed = new Date(value);
        return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10);
    }

    if (typeof value !== "string") {
        return null;
    }

    const trimmed = value.trim();
    if (!trimmed) {
        return null;
    }

    // 1. YYYY-MM-DD veya YYYY-MM-DDTHH:mm:ss...
    const isoMatch = /^(\d{4})-(\d{2})-(\d{2})(?:$|T|\s)/.exec(trimmed);
    if (isoMatch) {
        const year = Number(isoMatch[1]);
        const month = Number(isoMatch[2]);
        const day = Number(isoMatch[3]);
        return isValidCalendarDate(year, month, day) ? `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}` : null;
    }

    // 2. Türkçe tarih formatları: DD.MM.YYYY veya DD/MM/YYYY (isteğe bağlı saat ile)
    const trMatch = /^(\d{1,2})[./](\d{1,2})[./](\d{4})(?:$|\s)/.exec(trimmed);
    if (trMatch) {
        const day = Number(trMatch[1]);
        const month = Number(trMatch[2]);
        const year = Number(trMatch[3]);
        if (!isValidCalendarDate(year, month, day)) {
            return null;
        }
        return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }

    return null;
}
