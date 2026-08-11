import { Component, OnInit, signal, computed, inject, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { ActivatedRoute } from '@angular/router';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { ChatService, Conversation, ChatMessage } from './chat.service';

@Component({
  selector: 'app-chat',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule],
  templateUrl: './chat.component.html',
  styleUrls: ['./chat.component.scss']
})
export class ChatComponent implements OnInit {
  private chatService = inject(ChatService);
  private route = inject(ActivatedRoute);
  private sanitizer = inject(DomSanitizer);

  @ViewChild('messagesContainer') private messagesContainer!: ElementRef<HTMLDivElement>;

  conversations = signal<Conversation[]>([]);
  currentConversationId = signal<string | null>(null);
  messages = signal<ChatMessage[]>([]);
  inputMessage = signal('');
  isLoading = signal(false);
  isSidebarOpen = signal(true);
  suggestions = signal<string[]>([]);
  proposalId = signal<string | null>(null);
  currentTitle = signal('New Conversation');
  tokensUsed = signal(0);

  searchQuerySignal = signal('');
  get searchQuery(): string {
    return this.searchQuerySignal();
  }
  set searchQuery(value: string) {
    this.searchQuerySignal.set(value);
  }

  filteredConversations = computed(() => {
    const query = this.searchQuerySignal().toLowerCase().trim();
    const list = this.conversations();
    if (!query) return list;
    return list.filter(c => 
      c.title.toLowerCase().includes(query) || 
      c.last_message.toLowerCase().includes(query)
    );
  });

  ngOnInit() {
    this.route.paramMap.subscribe(params => {
      const pid = params.get('proposalId');
      this.proposalId.set(pid);
      this.loadSuggestions(pid || undefined);
    });

    this.loadConversations(true);
  }

  loadConversations(autoSelect: boolean = false) {
    this.chatService.getConversations().subscribe({
      next: (res) => {
        this.conversations.set(res.conversations);
        if (autoSelect) {
          if (res.conversations.length > 0) {
            this.selectConversation(res.conversations[0].id);
          } else {
            this.newChat();
          }
        }
      },
      error: (err) => {
        console.error('Failed to load conversations', err);
      }
    });
  }

  loadSuggestions(proposalId?: string) {
    this.chatService.getSuggestions(proposalId).subscribe({
      next: (res) => {
        this.suggestions.set(res.suggestions);
      },
      error: (err) => {
        console.error('Failed to load suggestions', err);
      }
    });
  }

  sendMessage(text?: string) {
    const msg = text || this.inputMessage();
    if (!msg.trim() || this.isLoading()) return;
    this.inputMessage.set('');
    this.isLoading.set(true);

    // Add user message immediately (optimistic UI)
    this.messages.update(msgs => [...msgs, { role: 'user', content: msg }]);
    
    // Add loading placeholder
    this.messages.update(msgs => [...msgs, { role: 'assistant', content: '', isLoading: true }]);
    this.scrollToBottom();

    this.chatService.sendMessage(msg, this.currentConversationId() || undefined, this.proposalId() || undefined).subscribe({
      next: (res) => {
        // Replace loading placeholder with real response
        this.messages.update(msgs => {
          const updated = [...msgs];
          if (updated.length > 0) {
            updated[updated.length - 1] = { role: 'assistant', content: res.reply };
          }
          return updated;
        });
        this.currentConversationId.set(res.conversation_id);
        this.currentTitle.set(res.title);
        this.tokensUsed.set(res.tokens_used);
        this.isLoading.set(false);
        this.loadConversations(false);
        this.scrollToBottom();
      },
      error: (err) => {
        console.error(err);
        this.messages.update(msgs => {
          const updated = [...msgs];
          if (updated.length > 0) {
            updated[updated.length - 1] = {
              role: 'assistant',
              content: 'Sorry, I encountered an error. Please try again.',
              isError: true
            };
          }
          return updated;
        });
        this.isLoading.set(false);
        this.scrollToBottom();
      }
    });
  }

  scrollToBottom() {
    setTimeout(() => {
      if (this.messagesContainer) {
        const el = this.messagesContainer.nativeElement;
        el.scrollTop = el.scrollHeight;
      }
    }, 50);
  }

  onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }
  }

  selectConversation(id: string) {
    this.currentConversationId.set(id);
    this.chatService.getHistory(id).subscribe({
      next: (data) => {
        this.messages.set(data.messages);
        this.currentTitle.set(data.title);
        this.scrollToBottom();
      },
      error: (err) => {
        console.error('Failed to load conversation history', err);
      }
    });
  }

  newChat() {
    this.chatService.newConversation().subscribe({
      next: (res) => {
        this.currentConversationId.set(res.conversation_id);
        this.messages.set([]);
        this.currentTitle.set('New Conversation');
        this.loadConversations(false);
      },
      error: (err) => {
        console.error('Failed to create new conversation', err);
      }
    });
  }

  deleteConversation(id: string, event: Event) {
    event.stopPropagation();
    this.chatService.deleteConversation(id).subscribe({
      next: () => {
        this.loadConversations(this.currentConversationId() === id);
      },
      error: (err) => {
        console.error('Failed to delete conversation', err);
      }
    });
  }

  autoResize(event: Event) {
    const textarea = event.target as HTMLTextAreaElement;
    textarea.style.height = 'auto';
    textarea.style.height = textarea.scrollHeight + 'px';
  }

  formatMessage(content: string): SafeHtml {
    if (!content) return '';
    const formatted = content
      // Bold
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      // Italic
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      // Bullet points
      .replace(/^[\•\-]\s+(.+)$/gm, '<li>$1</li>')
      // Wrap consecutive <li> in <ul>
      .replace(/(<li>.*<\/li>\n?)+/g, '<ul>$&</ul>')
      // Line breaks
      .replace(/\n\n/g, '</p><p>')
      .replace(/\n/g, '<br>')
      // Wrap in paragraph
      .replace(/^(.+)/, '<p>$1</p>')
      // Numbers and currency
      .replace(/(\$[\d,]+(?:\.\d{2})?)/g, '<span class="highlight-number">$1</span>');

    return this.sanitizer.bypassSecurityTrustHtml(formatted);
  }
}
export default ChatComponent;
