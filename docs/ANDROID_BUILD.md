# Guia de Empacotamento Android (APK / Google Play) — NOC Warriors

O projeto já nasce pré-configurado com `vite.config.js` (`base: './'`) e `capacitor.config.json` (`com.rlnet.nocwarriors`).

---

## 1. Pré-requisitos
- Node.js 20+
- Android Studio + Android SDK (para gerar APK/AAB assinado)
- JDK 17+

## 2. Instalar Capacitor e Adicionar Plataforma Android

Na raiz do projeto (`noc_warriors/`):

```bash
npm install @capacitor/core
npm install -D @capacitor/cli
npx cap add android
```

## 3. Build Web + Sincronização com Android

Sempre que atualizar o jogo:

```bash
npm run build
npx cap sync android
```

## 4. Gerar APK de Teste ou AAB para Google Play

Abra o projeto Android no Android Studio:

```bash
npx cap open android
```

Ou gere direto via Gradle dentro da pasta `android/`:

```bash
cd android
./gradlew assembleDebug       # Gera APK de debug para testar no celular
./gradlew bundleRelease       # Gera AAB assinado para enviar à Google Play Console
```

## 5. Checklist Antes de Publicar na Google Play
- Configurar ícone adaptativo do app e splash screen em `android/app/src/main/res/`.
- Configurar *Keystore* de assinatura de release (`key.properties`).
- Testar layouts **Vertical** e **Horizontal** em dispositivo físico Android e ativar modo imersivo/tela cheia se desejado via `@capacitor/status-bar`.
