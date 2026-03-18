import * as fs from 'fs';
import * as path from 'path';
import { metaApi } from '../core/meta-api';
import type { Creative, CreativesManifest } from '../creative/types';

export interface CreativeResult {
  creativeId: string;
  name: string;
  imageHash: string;
  personaId: string;
}

const CREATIVES_DIR = path.resolve('creatives');
const MANIFEST_PATH = path.join(CREATIVES_DIR, 'manifest.json');

/**
 * Carrega o manifesto de criativos fornecidos pelo time de marketing.
 * O time coloca imagens + manifest.json na pasta creatives/
 */
export function loadManifest(): CreativesManifest {
  if (!fs.existsSync(MANIFEST_PATH)) {
    throw new Error(
      `Manifesto nao encontrado em ${MANIFEST_PATH}.\n` +
      `O time de marketing deve criar o arquivo creatives/manifest.json.\n` +
      `Veja creatives/manifest.example.json como referencia.`
    );
  }

  const data = fs.readFileSync(MANIFEST_PATH, 'utf-8');
  const manifest = JSON.parse(data) as CreativesManifest;

  // Validar que as imagens existem
  for (const creative of manifest.creatives) {
    const imgPath = path.resolve(CREATIVES_DIR, creative.imagePath);
    if (!fs.existsSync(imgPath)) {
      throw new Error(`Imagem nao encontrada: ${imgPath} (criativo: ${creative.name})`);
    }
    // Normalizar caminho
    creative.imagePath = imgPath;
  }

  console.log(`[Upload] Manifesto carregado: ${manifest.creatives.length} criativos de "${manifest.createdBy}"`);
  return manifest;
}

/**
 * Faz upload de uma imagem para a conta Meta Ads e cria o ad creative.
 */
export async function uploadCreative(
  creative: Creative,
  pageId: string
): Promise<CreativeResult> {
  console.log(`[Upload] Enviando: ${creative.name}...`);

  if (!fs.existsSync(creative.imagePath)) {
    throw new Error(`Imagem nao encontrada: ${creative.imagePath}`);
  }

  const imageBuffer = fs.readFileSync(creative.imagePath);
  const fileName = path.basename(creative.imagePath);
  const uploadResponse = await metaApi.uploadImage(imageBuffer, fileName);

  const images = (uploadResponse as Record<string, Record<string, { hash: string }>>).images;
  const imageHash = images ? Object.values(images)[0]?.hash : null;

  if (!imageHash) {
    throw new Error(`Falha no upload da imagem: ${creative.name}`);
  }

  console.log(`[Upload] Imagem enviada! Hash: ${imageHash}`);

  // Criar ad creative com o copy do time de marketing
  const creativeParams = {
    name: `Creative - ${creative.name}`,
    object_story_spec: {
      page_id: pageId,
      link_data: {
        image_hash: imageHash,
        link: creative.landingPage,
        message: creative.bodyText,
        name: creative.headline,
        call_to_action: {
          type: creative.callToAction,
          value: { link: creative.landingPage },
        },
      },
    },
    degrees_of_freedom_spec: {
      creative_features_spec: {
        standard_enhancements: { enroll_status: 'OPT_IN' },
      },
    },
  };

  const creativeResponse = await metaApi.createAdCreative(creativeParams);

  if (creativeResponse.error) {
    throw new Error(`Erro ao criar creative: ${creativeResponse.error.message}`);
  }

  const creativeId = (creativeResponse as Record<string, unknown>).id as string;

  console.log(`[Upload] Creative criado! ID: ${creativeId}`);

  return {
    creativeId,
    name: creative.name,
    imageHash,
    personaId: creative.personaId,
  };
}

/**
 * Faz upload de todos os criativos do manifesto
 */
export async function uploadAllCreatives(
  creatives: Creative[],
  pageId: string
): Promise<CreativeResult[]> {
  const pending = creatives.filter((c) => !c.uploadedToMeta);

  if (pending.length === 0) {
    console.log('[Upload] Todos os criativos ja foram enviados.');
    return [];
  }

  console.log(`[Upload] Enviando ${pending.length} criativos para o Meta...`);

  const results: CreativeResult[] = [];

  const MAX_RETRIES = 3;

  for (let i = 0; i < pending.length; i++) {
    const creative = pending[i];
    console.log(`[Upload] [${i + 1}/${pending.length}] ${creative.name}`);

    let lastError: Error | null = null;

    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      try {
        const result = await uploadCreative(creative, pageId);
        results.push(result);

        creative.uploadedToMeta = true;
        creative.metaCreativeId = result.creativeId;
        creative.imageHash = result.imageHash;
        lastError = null;
        break;
      } catch (error) {
        lastError = error as Error;
        if (attempt < MAX_RETRIES - 1) {
          const delay = 2000 * Math.pow(2, attempt); // 2s, 4s, 8s
          console.warn(`[Upload] Tentativa ${attempt + 1}/${MAX_RETRIES} falhou: ${lastError.message}. Aguardando ${delay / 1000}s...`);
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
    }

    if (lastError) {
      console.error(`[Upload] FALHA DEFINITIVA: ${creative.name} - ${lastError.message} (apos ${MAX_RETRIES} tentativas)`);
    }
  }

  console.log(`[Upload] Concluido! ${results.length}/${pending.length} criativos enviados.`);

  return results;
}
