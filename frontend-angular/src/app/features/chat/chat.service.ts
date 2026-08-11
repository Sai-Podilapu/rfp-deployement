import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface ChatResponse {
  conversation_id: string;
  reply: string;
  title: string;
  message_count: number;
  tokens_used: number;
  timestamp: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp?: string;
  isLoading?: boolean;
  isError?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  message_count: number;
  created_at: string;
  last_message: string;
}

export interface ConversationHistory {
  conversation_id: string;
  title: string;
  messages: ChatMessage[];
  proposal_id?: string;
}

@Injectable({
  providedIn: 'root'
})
export class ChatService {
  private http = inject(HttpClient);
  private baseUrl = environment.apiBaseUrl;

  sendMessage(message: string, conversationId?: string, proposalId?: string): Observable<ChatResponse> {
    return this.http.post<ChatResponse>(`${this.baseUrl}/chat/message`, {
      message,
      conversation_id: conversationId || null,
      proposal_id: proposalId || null
    });
  }

  getConversations(): Observable<{ conversations: Conversation[] }> {
    return this.http.get<{ conversations: Conversation[] }>(`${this.baseUrl}/chat/conversations`);
  }

  getHistory(conversationId: string): Observable<ConversationHistory> {
    return this.http.post<ConversationHistory>(`${this.baseUrl}/chat/conversation/history`, {
      conversation_id: conversationId
    });
  }

  deleteConversation(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/chat/conversation/${id}`);
  }

  newConversation(): Observable<{ conversation_id: string }> {
    return this.http.post<{ conversation_id: string }>(`${this.baseUrl}/chat/new`, {});
  }

  getSuggestions(proposalId?: string): Observable<{ suggestions: string[] }> {
    return this.http.post<{ suggestions: string[] }>(`${this.baseUrl}/chat/suggestions`, {
      proposal_id: proposalId || null
    });
  }
}
export default ChatService;
