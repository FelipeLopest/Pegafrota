import { criarVisualizacaoCamera } from '../componentes/visualizar-camera.mjs';
import { abrirFormularioCamera } from '../formularios/formulario-camera.mjs';
import { abrirFormularioPareamento } from '../formularios/formulario-parear-camera.mjs';
import { abrirFormularioRevisao } from '../formularios/formulario-revisar-leitura.mjs';
import {
  el as criarElemento,
  botao,
  campo,
  modal,
  notificacao,
} from '../componentes/componentes-do-programa.mjs';
import { dadosCameras, baixarImagemCamera } from '../dados/dados-cameras.mjs';
import { contexto } from '../acesso/empresa-e-permissoes-do-usuario.mjs';

const rotulos = {
  uploading: 'Recebendo imagem',
  queued: 'Na fila',
  processing: 'Reconhecendo',
  waiting_consensus: 'Aguardando outra captura',
  review: 'Revisão necessária',
  done: 'Processada',
  ignored: 'Sem movimentação',
  error: 'Falha',
};
export async function telaCameras({ outlet: conteudoTela, setTitle: definirTitulo }) {
  definirTitulo('Câmeras e leituras');
  if (!contexto.can('cameras.read')) {
    conteudoTela.textContent = 'Sem permissão para consultar câmeras.';
    return;
  }
  let encerrada = false;
  let acaoEmAndamento = false;
  let versao = 0;
  let temporizador;
  const urls = new Set();
  const mensagem = criarElemento('p', { role: 'status', 'aria-live': 'polite', text: 'Reconhecimento pela nuvem. Duas fotos por passagem; confira a cota da sua conta CircuitDigest.' });
  const painel = criarElemento('div');
  const visualizacao = criarVisualizacaoCamera();
  const erros = criarElemento('p', { role: 'alert' });
  const acoes = criarElemento('div', { class: 'form-row' });
  acoes.append(botao({ label: 'Atualizar', onClick: () => atualizar() }));
  if (contexto.can('cameras.write'))
    acoes.append(
      botao({ label: 'Cadastrar câmera', variant: 'primary', onClick: () => editarCamera() }),
    );
  conteudoTela.replaceChildren(
    criarElemento('h1', { text: 'Câmeras e leituras' }),
    criarElemento('p', {
      text: '1. Cadastre e pareie a câmera. 2. Peça uma foto de teste e confira a linha. 3. Ative o registro automático na edição da câmera. O reconhecimento funciona no servidor; o aplicativo pode ser fechado. O uso sem câmera continua disponível pelas Viagens.',
    }),
    acoes,
    mensagem,
    erros,
    visualizacao.elemento,
    painel,
  );
  async function executar(acao) {
    if (acaoEmAndamento) return;
    acaoEmAndamento = true;
    try {
      await acao();
      await atualizar();
    } catch (erro) {
      notificacao(erro.message, { tone: 'danger' });
    } finally {
      acaoEmAndamento = false;
    }
  }
  const editarCamera = (camera = null) => abrirFormularioCamera(camera, { executar });

  const gerarChave = (camera) => abrirFormularioPareamento(camera, { executar });

  async function mostrarImagem(captura) {
    try {
      const imagem = await baixarImagemCamera(captura.object_path);
      if (encerrada) return;
      const endereco = URL.createObjectURL(imagem);
      urls.add(endereco);
      const fotografia = criarElemento('img', {
        src: endereco,
        alt: 'Captura da câmera para conferência',
        style: 'max-width:100%;max-height:65vh;object-fit:contain',
      });
      try { await fotografia.decode(); } catch { URL.revokeObjectURL(endereco); urls.delete(endereco); throw new Error('Não foi possível abrir a imagem. Solicite uma nova foto de teste.'); }
      if (encerrada) { URL.revokeObjectURL(endereco); urls.delete(endereco); return; }
      const moldura = criarElemento('div', { style: 'position:relative;display:inline-block;max-width:100%' }, [fotografia]);
      fotografia.style.display = 'block';
      const linha = captura.line_config;
      if (linha?.enabled && Number.isFinite(Number(linha.position))) {
        moldura.append(criarElemento('div', { style: `position:absolute;top:0;bottom:0;left:${Number(linha.position)*100}%;border-left:3px solid #f5bb36;pointer-events:none` }));
      }
      modal({ title: 'Conferir captura', onClose: () => { URL.revokeObjectURL(endereco); urls.delete(endereco); }, body: criarElemento('div', {}, [moldura,
        criarElemento('p', { text: linha ? `${linha.entryFrom === 'left' ? 'Esquerda → direita' : 'Direita → esquerda'}: ENTRADA. O sentido inverso é SAÍDA. Revisão ${captura.line_revision}.` : 'Captura de firmware anterior, sem linha virtual.' })]) });
    } catch (erro) {
      notificacao(erro.message, { tone: 'danger' });
    }
  }

  const revisar = (captura) => abrirFormularioRevisao(captura, { executar, mostrarImagem });

  async function atualizar() {
    const atual = ++versao;
    try {
      const [cameras, capturas] = await Promise.all([
        dadosCameras.listar(),
        contexto.can('ocr.read') ? dadosCameras.capturas() : [],
      ]);
      if (encerrada || atual !== versao) return;
      erros.textContent = '';
      visualizacao.atualizar(cameras);
      const lista = cameras.map((camera) => {
        const online = camera.last_seen_at && Date.now() - Date.parse(camera.last_seen_at) < 90000;
        const acoesCamera = criarElemento('div', { class: 'form-row' });
        if (contexto.can('cameras.write'))
          acoesCamera.append(
            botao({ label: 'Editar', onClick: () => editarCamera(camera) }),
            botao({ label: 'Pedir foto de teste', onClick: () => executar(async () => { await dadosCameras.solicitarFoto(camera.id); notificacao('Foto solicitada. Com a câmera conectada, aguarde até 30 segundos e abra a captura de teste abaixo.'); }) }),
            botao({ label: 'Parear câmera', onClick: () => gerarChave(camera) }),
            botao({
              label: 'Revogar chave',
              onClick: () => {
                const janela = modal({
                  title: 'Desconectar câmera?',
                  body: criarElemento('p', {
                    text: 'A câmera deixará de enviar capturas até receber uma nova chave.',
                  }),
                  footer: botao({
                    label: 'Revogar e desconectar',
                    onClick: () =>
                      executar(async () => {
                        await dadosCameras.chave(camera.id, true);
                        janela.close();
                      }),
                  }),
                });
              },
            }),
          );
        return criarElemento('article', { class: 'card' }, [
          criarElemento('h2', { text: camera.name }),
          criarElemento('p', {
            text: `${camera.active ? (online ? (camera.device_status === 'ready' ? 'Online' : camera.device_status === 'processor_not_configured' ? 'Online · configure a chave CircuitDigest no servidor' : 'Dispositivo conectado: ' + (camera.device_status || 'aguardando estado')) : 'Sem comunicação recente') : 'Desativada'} · ${camera.automatic_enabled ? 'Automação ligada' : 'Somente revisão'} · ${camera.settings?.line?.entryFrom === 'right' ? 'Entrada: direita → esquerda' : 'Entrada: esquerda → direita'}`,
          }),
          camera.device_version && !/^pnf-camera-1\.3\.[1-9]/.test(camera.device_version) ? criarElemento('p', { text: 'Firmware anterior: atualize para 1.3.1 para usar a imagem ao vivo.' }) : null,
          acoesCamera,
        ]);
      });
      const linhas = capturas.map((captura) => {
        const acoesCaptura = criarElemento('div', { class: 'form-row' });
        if (!captura.image_deleted_at && Date.now() - Date.parse(captura.received_at) < 86400000)
          acoesCaptura.append(
            botao({ label: 'Ver imagem', onClick: () => mostrarImagem(captura) }),
          );
        if (
          ['review', 'waiting_consensus'].includes(captura.status) &&
          !captura.image_deleted_at &&
          Date.now() - Date.parse(captura.captured_at) < 86400000 &&
          contexto.can('ocr.operate') && captura.capture_kind === 'crossing'
        )
          acoesCaptura.append(botao({ label: 'Revisar', onClick: () => revisar(captura) }), botao({ label: 'Descartar', onClick: () => {
            const janela=modal({ title:'Descartar esta passagem?', body:criarElemento('p',{text:'As capturas desta passagem serão marcadas como descartadas, sem alterar veículos ou viagens.'}), footer:botao({label:'Confirmar descarte',onClick:()=>executar(async()=>{await dadosCameras.ignorar(captura.id);janela.close();})}) });
          } }));
        return criarElemento('tr', {}, [
          criarElemento('td', { text: new Date(captura.captured_at).toLocaleString('pt-BR') }),
          criarElemento('td', {
            text: cameras.find((c) => c.id === captura.camera_id)?.name || 'Câmera',
          }),
          criarElemento('td', { text: captura.capture_kind === 'preview' ? 'Foto de teste (sem OCR)' : captura.suggested_plate || '—' }),
          criarElemento('td', {
            text: `${rotulos[captura.status] || captura.status}${captura.result?.rejectionReason || captura.result?.reason || captura.error_message ? ' · ' + (captura.result?.rejectionReason || captura.result?.reason || captura.error_message) : ''}`,
          }),
          criarElemento('td', { text: captura.detected_direction === 'entry' ? 'Entrada' : captura.detected_direction === 'exit' ? 'Saída' : '—' }),
          criarElemento('td', {}, [acoesCaptura]),
        ]);
      });
      painel.replaceChildren(
        ...lista,
        cameras.length
          ? criarElemento('h2', { text: 'Últimas capturas' })
          : criarElemento('p', {
              text: 'Nenhuma câmera cadastrada. Você pode usar todas as funções de frota e viagens sem ela.',
            }),
        criarElemento('table', { class: 'table' }, [
          criarElemento('thead', {}, [
            criarElemento(
              'tr',
              {},
              ['Quando', 'Câmera', 'Placa', 'Resultado', 'Sentido', 'Ações'].map((text) =>
                criarElemento('th', { text }),
              ),
            ),
          ]),
          criarElemento('tbody', {}, linhas),
        ]),
      );
    } catch (erro) {
      if (!encerrada && atual === versao) erros.textContent = erro.message;
    }
  }
  const aoProcessar = () => atualizar();
  addEventListener('pnf:captura-processada', aoProcessar);
  atualizar();
  temporizador = setInterval(atualizar, 10000);
  return () => {
    encerrada = true;
    visualizacao.encerrar();
    clearInterval(temporizador);
    removeEventListener('pnf:captura-processada', aoProcessar);
    for (const url of urls) URL.revokeObjectURL(url);
  };
}
