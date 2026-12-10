export class ApiError extends Error {
    statusCode;
    constructor(statusCode, message) {
        super(message);
        this.statusCode = statusCode;
        Object.setPrototypeOf(this, ApiError.prototype);
    }
    static badRequest(msg) {
        return new ApiError(400, msg);
    }
    static unauthorized(msg = 'Not authorized') {
        return new ApiError(401, msg);
    }
    static forbidden(msg = 'Forbidden') {
        return new ApiError(403, msg);
    }
    static notFound(msg = 'Not found') {
        return new ApiError(404, msg);
    }
}
//# sourceMappingURL=ApiError.js.map