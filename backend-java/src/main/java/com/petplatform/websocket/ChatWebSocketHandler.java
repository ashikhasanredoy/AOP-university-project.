package com.petplatform.websocket;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.*;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import java.io.IOException;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class ChatWebSocketHandler extends TextWebSocketHandler {

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final Map<String, Set<WebSocketSession>> roomSessions = new ConcurrentHashMap<>();
    private final Set<WebSocketSession> allSessions = ConcurrentHashMap.newKeySet();

    @Override
    public void afterConnectionEstablished(WebSocketSession session) throws Exception {
        allSessions.add(session);
        String conversationId = getConversationId(session);
        if (conversationId != null) {
            roomSessions.computeIfAbsent(conversationId, k -> ConcurrentHashMap.newKeySet()).add(session);
        }
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) throws Exception {
        String payload = message.getPayload();
        String conversationId = getConversationId(session);

        if (conversationId != null && roomSessions.containsKey(conversationId)) {
            for (WebSocketSession s : roomSessions.get(conversationId)) {
                if (s.isOpen()) {
                    s.sendMessage(new TextMessage(payload));
                }
            }
        } else {
            // Echo or broadcast
            for (WebSocketSession s : allSessions) {
                if (s.isOpen() && !s.getId().equals(session.getId())) {
                    s.sendMessage(new TextMessage(payload));
                }
            }
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) throws Exception {
        allSessions.remove(session);
        String conversationId = getConversationId(session);
        if (conversationId != null && roomSessions.containsKey(conversationId)) {
            roomSessions.get(conversationId).remove(session);
        }
    }

    private String getConversationId(WebSocketSession session) {
        String path = session.getUri() != null ? session.getUri().getPath() : "";
        if (path.contains("/ws/chat/")) {
            String sub = path.substring(path.indexOf("/ws/chat/") + 9);
            return sub.replace("/", "");
        }
        return null;
    }
}
