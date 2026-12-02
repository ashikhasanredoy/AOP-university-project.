package com.petplatform.common;

import java.util.HashMap;
import java.util.Map;

public class ApiResponse {

    public static Map<String, Object> success(String message) {
        Map<String, Object> map = new HashMap<>();
        map.put("success", true);
        map.put("message", message);
        return map;
    }

    public static Map<String, Object> success(String key, Object data) {
        Map<String, Object> map = new HashMap<>();
        map.put("success", true);
        map.put(key, data);
        return map;
    }

    public static Map<String, Object> error(String message) {
        Map<String, Object> map = new HashMap<>();
        map.put("success", false);
        map.put("error", message);
        map.put("detail", message);
        return map;
    }
}
