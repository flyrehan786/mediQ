import { Component, ElementRef, ViewChild, AfterViewChecked } from '@angular/core';
import { ApiService } from '../../services/api.service';

interface ChatMessage {
  role: 'user' | 'ai';
  text: string;
  time: Date;
  error?: boolean;
}

@Component({
  selector: 'app-ai-chat',
  templateUrl: './ai-chat.component.html',
  styleUrls: ['./ai-chat.component.css']
})
export class AiChatComponent implements AfterViewChecked {
  @ViewChild('messagesContainer') private messagesContainer!: ElementRef;

  isOpen = false;
  prompt = '';
  loading = false;
  messages: ChatMessage[] = [
    {
      role: 'ai',
      text: 'Hi! I\'m your MediQ AI assistant. Ask me anything about your lab data — patients, orders, revenue, test statistics, and more.',
      time: new Date()
    }
  ];

  private shouldScrollToBottom = false;

  constructor(private api: ApiService) {}

  ngAfterViewChecked() {
    if (this.shouldScrollToBottom) {
      this.scrollToBottom();
      this.shouldScrollToBottom = false;
    }
  }

  toggle() {
    this.isOpen = !this.isOpen;
    if (this.isOpen) {
      this.shouldScrollToBottom = true;
    }
  }

  close() {
    this.isOpen = false;
  }

  send() {
    const question = this.prompt.trim();
    if (!question || this.loading) return;

    this.messages.push({ role: 'user', text: question, time: new Date() });
    this.prompt = '';
    this.loading = true;
    this.shouldScrollToBottom = true;

    this.api.askAi(question).subscribe({
      next: (res: any) => {
        this.messages.push({ role: 'ai', text: res.answer, time: new Date() });
        this.loading = false;
        this.shouldScrollToBottom = true;
      },
      error: (err) => {
        const msg = err?.error?.error || 'Something went wrong. Please try again.';
        this.messages.push({ role: 'ai', text: msg, time: new Date(), error: true });
        this.loading = false;
        this.shouldScrollToBottom = true;
      }
    });
  }

  onKeydown(event: KeyboardEvent) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.send();
    }
  }

  clearChat() {
    this.messages = [
      {
        role: 'ai',
        text: 'Chat cleared. Ask me anything about your lab!',
        time: new Date()
      }
    ];
  }

  private scrollToBottom() {
    try {
      this.messagesContainer.nativeElement.scrollTop =
        this.messagesContainer.nativeElement.scrollHeight;
    } catch {}
  }
}
