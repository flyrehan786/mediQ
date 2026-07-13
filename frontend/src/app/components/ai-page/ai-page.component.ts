import {
  Component, ElementRef, ViewChild,
  AfterViewChecked, OnInit, ChangeDetectorRef
} from '@angular/core';
import { trigger, transition, style, animate, query, stagger } from '@angular/animations';
import { ApiService } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';

interface ChatMessage {
  role: 'user' | 'ai';
  html: string;
  time: Date;
  error?: boolean;
  id: number;
}

@Component({
  selector: 'app-ai-page',
  templateUrl: './ai-page.component.html',
  styleUrls: ['./ai-page.component.css'],
  animations: [
    trigger('msgIn', [
      transition(':enter', [
        style({ opacity: 0, transform: 'translateY(22px)' }),
        animate('480ms cubic-bezier(.16,1,.3,1)',
          style({ opacity: 1, transform: 'translateY(0)' }))
      ])
    ]),
    trigger('greetingOut', [
      transition(':leave', [
        animate('350ms cubic-bezier(.4,0,1,1)',
          style({ opacity: 0, transform: 'translateY(-28px)' }))
      ])
    ]),
    trigger('inputRise', [
      transition('center => bottom', [
        animate('400ms cubic-bezier(.4,0,.2,1)')
      ])
    ])
  ]
})
export class AiPageComponent implements OnInit, AfterViewChecked {
  @ViewChild('messagesEl') private messagesEl!: ElementRef;
  @ViewChild('inputEl') inputEl!: ElementRef;

  prompt = '';
  loading = false;
  hasStarted = false;      // flips to true after first send
  private shouldScroll = false;
  private msgCounter = 0;

  currentUser: any = null;
  firstName = '';
  isSuperAdmin = false;

  messages: ChatMessage[] = [];

  chips = [
    'Total patients registered',
    'Revenue this month?',
    'How many orders are pending?',
    'Top ordered tests?',
    'Unpaid orders count?',
  ];

  constructor(
    private api: ApiService,
    private auth: AuthService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    this.currentUser = this.auth.currentUserValue;
    this.isSuperAdmin = this.auth.isSuperAdmin();
    const fullName: string =
      this.currentUser?.user?.full_name ||
      this.currentUser?.user?.username || '';
    this.firstName = fullName.split(' ')[0] || 'there';
  }

  ngAfterViewChecked() {
    if (this.shouldScroll) {
      this.scrollToBottom();
      this.shouldScroll = false;
    }
  }

  useChip(label: string) {
    this.prompt = label;
    this.send();
  }

  send() {
    const question = this.prompt.trim();
    if (!question || this.loading) return;

    if (!this.hasStarted) { this.hasStarted = true; }

    this.messages.push({
      role: 'user',
      html: this.escapeHtml(question),
      time: new Date(),
      id: ++this.msgCounter
    });
    this.prompt = '';
    this.loading = true;
    this.shouldScroll = true;
    this.cdr.detectChanges();

    this.api.askAi(question).subscribe({
      next: (res: any) => {
        this.messages.push({
          role: 'ai',
          html: this.markdownToHtml(res.answer),
          time: new Date(),
          id: ++this.msgCounter
        });
        this.loading = false;
        this.shouldScroll = true;
      },
      error: (err: any) => {
        const msg = err?.error?.error || 'Something went wrong. Please try again.';
        this.messages.push({
          role: 'ai',
          html: this.escapeHtml(msg),
          time: new Date(),
          error: true,
          id: ++this.msgCounter
        });
        this.loading = false;
        this.shouldScroll = true;
      }
    });
  }

  onKeydown(e: KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); this.send(); }
  }

  clearChat() {
    this.messages = [];
    this.hasStarted = false;
  }

  getInitials(): string {
    const name = this.currentUser?.user?.full_name || this.currentUser?.user?.username || 'U';
    return name.split(' ').map((w: string) => w[0]).join('').toUpperCase().slice(0, 2);
  }

  trackById(_: number, m: ChatMessage) { return m.id; }

  private scrollToBottom() {
    try { this.messagesEl.nativeElement.scrollTop = this.messagesEl.nativeElement.scrollHeight; } catch {}
  }

  private escapeHtml(t: string) {
    return t.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  private markdownToHtml(text: string): string {
    let h = this.escapeHtml(text);
    h = h.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    h = h.replace(/\*(.+?)\*/g, '<em>$1</em>');
    h = h.replace(/`(.+?)`/g, '<code>$1</code>');
    h = h.replace(/^[-•]\s+(.+)$/gm, '<li>$1</li>');
    h = h.replace(/(<li>[\s\S]*?<\/li>)/g, '<ul>$1</ul>');
    h = h.replace(/^\d+\.\s+(.+)$/gm, '<li>$1</li>');
    h = h.replace(/\n\n/g, '<br><br>');
    h = h.replace(/\n/g, '<br>');
    return h;
  }
}
