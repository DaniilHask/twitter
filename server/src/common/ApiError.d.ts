export declare class ApiError extends Error {
    statusCode: number;
    constructor(statusCode: number, message: string);
    static badRequest(msg: string): ApiError;
    static unauthorized(msg?: string): ApiError;
    static forbidden(msg?: string): ApiError;
    static notFound(msg?: string): ApiError;
}
//# sourceMappingURL=ApiError.d.ts.map