export type Node = { id: string; label: string; sub?: string };
export type Message = { from: string; to: string; label: string; detail: string; layer?: string };
export type Scenario = { title: string; nodes: Node[]; messages: Message[] };

export const scenarios: Record<string, Scenario> = {
  "http-get": {
    title: "HTTP GET",
    nodes: [
      { id: "c", label: "Client", sub: "Browser" },
      { id: "s", label: "Server", sub: "example.com:80" },
    ],
    messages: [
      {
        from: "c",
        to: "s",
        label: "SYN",
        layer: "TCP",
        detail: "الـ client بيطلب يفتح connection",
      },
      { from: "s", to: "c", label: "SYN-ACK", layer: "TCP", detail: "الـ server موافق" },
      {
        from: "c",
        to: "s",
        label: "ACK",
        layer: "TCP",
        detail: "الـ connection اتفتح (3-way handshake)",
      },
      {
        from: "c",
        to: "s",
        label: "GET /index.html",
        layer: "HTTP",
        detail: "الـ client بيطلب الصفحة",
      },
      {
        from: "s",
        to: "c",
        label: "200 OK + HTML",
        layer: "HTTP",
        detail: "الـ server بيرد بالصفحة",
      },
      { from: "c", to: "s", label: "FIN", layer: "TCP", detail: "نقفل الـ connection" },
    ],
  },
  "tcp-handshake": {
    title: "TCP 3-way handshake",
    nodes: [
      { id: "c", label: "Client" },
      { id: "s", label: "Server" },
    ],
    messages: [
      {
        from: "c",
        to: "s",
        label: "SYN  seq=x",
        layer: "TCP",
        detail: "الـ client بيبعت رقم بداية x",
      },
      {
        from: "s",
        to: "c",
        label: "SYN-ACK  seq=y, ack=x+1",
        layer: "TCP",
        detail: "الـ server بيأكد x وبيبعت رقمه y",
      },
      {
        from: "c",
        to: "s",
        label: "ACK  ack=y+1",
        layer: "TCP",
        detail: "الـ client بيأكد y، والـ connection جاهز",
      },
    ],
  },
  "dns-lookup": {
    title: "DNS lookup",
    nodes: [
      { id: "c", label: "Client" },
      { id: "r", label: "Resolver", sub: "ISP DNS" },
      { id: "a", label: "Authoritative", sub: "example.com" },
    ],
    messages: [
      {
        from: "c",
        to: "r",
        label: "example.com A?",
        layer: "DNS",
        detail: "الـ client بيسأل: الـ IP بتاع example.com إيه؟",
      },
      {
        from: "r",
        to: "a",
        label: "example.com A?",
        layer: "DNS",
        detail: "الـ resolver مش عارف، فبيسأل الـ server المسؤول",
      },
      { from: "a", to: "r", label: "93.184.216.34", layer: "DNS", detail: "الرد بالـ IP" },
      {
        from: "r",
        to: "c",
        label: "93.184.216.34",
        layer: "DNS",
        detail: "الـ resolver بيرجّع الـ IP وبيحفظه في الـ cache",
      },
    ],
  },
};
