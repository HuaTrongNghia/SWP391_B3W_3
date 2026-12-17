package com.horsetrack.equinecare.common.exception;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

/** Các lỗi nghiệp vụ đầu vào được trả cùng lúc, theo từng trường. */
public class FieldValidationException extends IllegalArgumentException {
    private final Map<String, String> errors;

    public FieldValidationException(Map<String, String> errors) {
        super(String.join(" ", errors.values()));
        this.errors = Collections.unmodifiableMap(new LinkedHashMap<>(errors));
    }

    public Map<String, String> getErrors() {
        return errors;
    }
}
