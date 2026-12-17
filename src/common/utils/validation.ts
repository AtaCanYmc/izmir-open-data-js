import { ValidationError } from "../errors/index.js";

export type ResponseValidator<T = unknown> = (data: unknown, context?: { url?: string }) => T;

export type FieldType = "string" | "number" | "boolean" | "object" | "array";

export interface FieldRule {
    type: FieldType | FieldType[];
    optional?: boolean;
    nullable?: boolean;
}

export type ObjectSchema = Record<string, FieldRule>;

/**
 * Değerin düz bir JSON nesnesi (array/null hariç) olup olmadığını kontrol eder.
 */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function matchesFieldType(value: unknown, expected: FieldType): boolean {
    switch (expected) {
        case "string":
            return typeof value === "string";
        case "number":
            return typeof value === "number" && Number.isFinite(value);
        case "boolean":
            return typeof value === "boolean";
        case "array":
            return Array.isArray(value);
        case "object":
            return isPlainObject(value);
    }
}

/**
 * Değerin nesne olduğunu doğrular, değilse ValidationError fırlatır.
 */
export function assertObject(data: unknown, url?: string): Record<string, unknown> {
    if (!isPlainObject(data)) {
        throw new ValidationError("API yanıtı geçerli bir JSON nesnesi olmalıdır.", ["root: expected object"], { url });
    }
    return data;
}

/**
 * Değerin dizi olduğunu doğrular, değilse ValidationError fırlatır.
 */
export function assertArray(data: unknown, url?: string): unknown[] {
    if (!Array.isArray(data)) {
        throw new ValidationError("API yanıtı geçerli bir dizi olmalıdır.", ["root: expected array"], { url });
    }
    return data;
}

function validateObjectFields(
    record: Record<string, unknown>,
    schema: ObjectSchema,
    pathPrefix: string,
    errors: string[],
): void {
    for (const [field, rule] of Object.entries(schema)) {
        const value = record[field];
        const fieldPath = pathPrefix ? `${pathPrefix}.${field}` : field;

        if (value === undefined) {
            if (!rule.optional) {
                errors.push(`${fieldPath}: zorunlu alan eksik`);
            }
            continue;
        }

        if (value === null) {
            if (!rule.nullable) {
                errors.push(`${fieldPath}: null olamaz`);
            }
            continue;
        }

        const allowedTypes = Array.isArray(rule.type) ? rule.type : [rule.type];
        if (!allowedTypes.some((type) => matchesFieldType(value, type))) {
            errors.push(`${fieldPath}: beklenen tip (${allowedTypes.join(" | ")})`);
        }
    }
}

/**
 * Nesne şeması için çalışma zamanı doğrulayıcısı oluşturur.
 */
export function createObjectValidator<T = Record<string, unknown>>(schema: ObjectSchema): ResponseValidator<T> {
    return (data: unknown, context?: { url?: string }): T => {
        const record = assertObject(data, context?.url);
        const errors: string[] = [];
        validateObjectFields(record, schema, "", errors);

        if (errors.length > 0) {
            throw new ValidationError(`API yanıtı şema doğrulamasından geçemedi: ${errors.join("; ")}`, errors, {
                url: context?.url,
            });
        }

        return record as T;
    };
}

/**
 * Nesne dizisi şeması için çalışma zamanı doğrulayıcısı oluşturur.
 */
export function createArrayValidator<T = Record<string, unknown>>(itemSchema: ObjectSchema): ResponseValidator<T[]> {
    return (data: unknown, context?: { url?: string }): T[] => {
        const items = assertArray(data, context?.url);
        const errors: string[] = [];

        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            if (!isPlainObject(item)) {
                errors.push(`[${i}]: nesne bekleniyor`);
                continue;
            }
            validateObjectFields(item, itemSchema, `[${i}]`, errors);
        }

        if (errors.length > 0) {
            throw new ValidationError(`API dizi yanıtı şema doğrulamasından geçemedi: ${errors.join("; ")}`, errors, {
                url: context?.url,
            });
        }

        return items as T[];
    };
}
