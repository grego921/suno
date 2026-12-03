# Sonora — estúdio de música com IA (open source)

Site em Next.js para criar músicas com o **ACE-Step 1.5**, que roda no Google Colab e é acessado por um túnel da Cloudflare.

- Tema escuro e responsivo (celular, tablet e computador), fontes Inter e Space Grotesk
- Estilo da música com tags rápidas, botões **Inspirar** e **Melhorar**
- Editor de letra com marcações (verso, refrão, ponte…) ou modo **Instrumental**
- Duração, número de versões e opções avançadas (idioma, BPM, tom, compasso, formato, semente, modo “pensar”)
- Biblioteca com capas geradas, player fixo, download e histórico salvo no navegador

O nome exibido fica em `lib/brand.ts`.

## Publicar na Vercel

1. Em [vercel.com/new](https://vercel.com/new), importe o repositório do GitHub.
2. Em **Root Directory**, escolha `web`.
3. Clique em **Deploy**. Não precisa de variáveis de ambiente.

Depois disso, cada envio para a branch `main` publica o site de novo automaticamente.

## Conectar ao Colab

1. Abra `ACE-Step-Colab.ipynb` no Google Colab e escolha a GPU A100, L4 ou T4 (a T4 é experimental; se falhar com erro NaN, use A100 ou L4).
2. Na célula principal, coloque o endereço do site da Vercel em `SITE_URL`.
3. Rode o notebook. No fim, ele mostra um link pronto (`…/?api=…&token=…`) que abre o site já conectado.

Também dá para colar o endereço do túnel e o token em **Configurações** no site.

## Rodar localmente

```bash
cd web
npm ci
npm run dev
```
