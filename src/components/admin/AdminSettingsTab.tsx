import React, { useEffect, useState } from 'react';
import { CheckCircle2, ImagePlus, Instagram, Plus, Save, Trash2 } from 'lucide-react';
import { saveSiteSettingsAdmin } from '../../lib/firestoreService';
import type { ManualInstagramPost, SiteSettings } from '../../lib/types';
import { compressImageFileToDataUrl, generateSafeId } from '../../lib/validation';

interface AdminSettingsTabProps {
  settings: SiteSettings;
  actorUid: string;
  actorEmail: string;
  onNotify: (msg: string) => void;
}

export const AdminSettingsTab: React.FC<AdminSettingsTabProps> = ({
  settings,
  actorUid,
  actorEmail,
  onNotify,
}) => {
  const [form, setForm] = useState<SiteSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [metaStatus, setMetaStatus] = useState<'checking' | 'connected' | 'manual'>('checking');

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  useEffect(() => {
    fetch('/api/instagram')
      .then((r) => r.json())
      .then((data: { configured?: boolean; source?: string }) => {
        const isAuto =
          data.source === 'meta_api' ||
          data.source === 'behold_feed' ||
          data.source === 'public_profile';
        setMetaStatus(isAuto ? 'connected' : 'manual');
      })
      .catch(() => setMetaStatus('manual'));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      await saveSiteSettingsAdmin(form, actorUid, actorEmail);
      onNotify('Configurações salvas e publicadas no site!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao salvar configurações.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 360);
      setForm((prev) => ({ ...prev, customLogoUrl: dataUrl }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao enviar logomarca.');
    } finally {
      e.target.value = '';
    }
  };

  const addManualPost = () => {
    if (form.manualInstagramPosts.length >= 3) return;
    const next: ManualInstagramPost = {
      id: generateSafeId('ig'),
      caption: '',
      imageUrl: '',
      permalink: form.instagramUrl || 'https://www.instagram.com/casadolevii/',
      mediaType: 'IMAGE',
      timestamp: new Date().toISOString(),
    };
    setForm((prev) => ({
      ...prev,
      manualInstagramPosts: [...prev.manualInstagramPosts, next],
    }));
  };

  const updateManualPost = (index: number, patch: Partial<ManualInstagramPost>) => {
    setForm((prev) => {
      const copy = [...prev.manualInstagramPosts];
      copy[index] = { ...copy[index], ...patch };
      return { ...prev, manualInstagramPosts: copy };
    });
  };

  const removeManualPost = (index: number) => {
    setForm((prev) => ({
      ...prev,
      manualInstagramPosts: prev.manualInstagramPosts.filter((_, i) => i !== index),
    }));
  };

  const handlePostImageUpload = async (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 640);
      updateManualPost(index, { imageUrl: dataUrl });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao enviar imagem do Instagram.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-8">
      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl bg-[#F46B35]/12 border border-[#F46B35]/35 px-4 py-3 text-sm text-[#9c2f06]"
        >
          {errorMsg}
        </div>
      )}

      {/* WhatsApp Pix & Reservations */}
      <div className="bg-[#FFFDF8] border border-[#171923]/12 rounded-2xl p-6 space-y-4">
        <h3 className="font-display text-lg font-extrabold text-[#171923]">
          Pix via WhatsApp e Prazo de Reservas
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-[#171923] mb-1">
              Número WhatsApp (somente dígitos com DDI 55 + DDD) *
            </label>
            <input
              type="text"
              value={form.whatsappNumber}
              onChange={(e) =>
                setForm((p) => ({ ...p, whatsappNumber: e.target.value.replace(/\D/g, '') }))
              }
              placeholder="5514981993334"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF3E6] border border-[#171923]/15 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#171923] mb-1">
              Prazo padrão das reservas temporárias (horas: 1 a 168)
            </label>
            <input
              type="number"
              min={1}
              max={168}
              value={form.reservationHours}
              onChange={(e) =>
                setForm((p) => ({ ...p, reservationHours: Number(e.target.value) || 48 }))
              }
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF3E6] border border-[#171923]/15 text-sm font-mono tabular-nums"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-[#171923] mb-1">
              Mensagem preenchida automaticamente ao clicar em Presentear com Pix
            </label>
            <input
              type="text"
              maxLength={240}
              value={form.pixWhatsappMessage}
              onChange={(e) => setForm((p) => ({ ...p, pixWhatsappMessage: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF3E6] border border-[#171923]/15 text-sm"
            />
          </div>
        </div>
      </div>

      {/* Hero & Banners */}
      <div className="bg-[#FFFDF8] border border-[#171923]/12 rounded-2xl p-6 space-y-4">
        <h3 className="font-display text-lg font-extrabold text-[#171923]">
          Textos da Página Inicial, Banner e Logomarca
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-[#171923] mb-1">Título principal</label>
            <input
              type="text"
              maxLength={180}
              value={form.heroTitle}
              onChange={(e) => setForm((p) => ({ ...p, heroTitle: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF3E6] border border-[#171923]/15 text-sm"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-[#171923] mb-1">Subtítulo</label>
            <textarea
              rows={2}
              maxLength={400}
              value={form.heroSubtitle}
              onChange={(e) => setForm((p) => ({ ...p, heroSubtitle: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF3E6] border border-[#171923]/15 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#171923] mb-1">Slogan</label>
            <input
              type="text"
              maxLength={160}
              value={form.heroSlogan}
              onChange={(e) => setForm((p) => ({ ...p, heroSlogan: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF3E6] border border-[#171923]/15 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#171923] mb-1">Botão principal</label>
            <input
              type="text"
              maxLength={80}
              value={form.heroCtaLabel}
              onChange={(e) => setForm((p) => ({ ...p, heroCtaLabel: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF3E6] border border-[#171923]/15 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#171923] mb-1">Título do banner</label>
            <input
              type="text"
              maxLength={160}
              value={form.bannerTitle}
              onChange={(e) => setForm((p) => ({ ...p, bannerTitle: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF3E6] border border-[#171923]/15 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#171923] mb-1">
              Subtítulo do banner
            </label>
            <input
              type="text"
              maxLength={300}
              value={form.bannerSubtitle}
              onChange={(e) => setForm((p) => ({ ...p, bannerSubtitle: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF3E6] border border-[#171923]/15 text-sm"
            />
          </div>
          <div className="md:col-span-2 space-y-2">
            <label className="block text-xs font-bold text-[#171923]">
              Logomarca customizada (deixe vazio para manter o monograma oficial LEVI)
            </label>
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FFBF27] text-[#171923] text-xs font-bold cursor-pointer">
                <ImagePlus className="w-4 h-4" />
                Enviar logomarca
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
              </label>
              {form.customLogoUrl && (
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, customLogoUrl: '' }))}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#171923]/15 text-xs font-semibold text-[#171923] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Restaurar monograma oficial
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Progress milestone messages */}
      <div className="bg-[#FFFDF8] border border-[#171923]/12 rounded-2xl p-6 space-y-4">
        <h3 className="font-display text-lg font-extrabold text-[#171923]">
          Mensagens divertidas do Progresso da Missão
        </h3>
        <div className="grid grid-cols-1 gap-3">
          {(
            [
              ['p0', '0% a 24%'],
              ['p25', '25% a 49%'],
              ['p50', '50% a 74%'],
              ['p75', '75% a 99%'],
              ['p100', '100% (Missão cumprida!)'],
            ] as const
          ).map(([key, label]) => (
            <div key={key}>
              <label className="block text-xs font-bold text-[#171923] mb-1">{label}</label>
              <input
                type="text"
                maxLength={200}
                value={form.progressMessages[key]}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    progressMessages: { ...p.progressMessages, [key]: e.target.value },
                  }))
                }
                className="w-full px-3.5 py-2 rounded-xl bg-[#FAF3E6] border border-[#171923]/15 text-sm"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Instagram Integration */}
      <div className="bg-[#FFFDF8] border border-[#171923]/12 rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Instagram className="w-5 h-5 text-[#F46B35]" />
            <h3 className="font-display text-lg font-extrabold text-[#171923]">
              Integração com Instagram ({form.instagramHandle.replace(/^@+/, '') || 'casadolevi'})
            </h3>
          </div>
          <span className="text-xs font-semibold text-[#276C79]">
            {metaStatus === 'connected' ? (
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4" /> Sincronização automática ativa (atualiza a cada 5 min)
              </span>
            ) : (
              'Configure INSTAGRAM_FEED_URL (Behold.so) ou INSTAGRAM_ACCESS_TOKEN (Meta) nos Secrets'
            )}
          </span>
        </div>

        <div className="rounded-xl bg-[#276C79]/8 border border-[#276C79]/20 p-3.5 text-xs text-[#171923]/80 leading-relaxed">
          <p className="font-bold text-[#276C79] mb-1">
            Como ativar a atualização 100% automática das 3 últimas publicações:
          </p>
          <p>
            Adicione nos <strong>Secrets</strong> do servidor a variável{' '}
            <code className="font-mono font-semibold">INSTAGRAM_FEED_URL</code> (link de feed JSON do
            Behold.so conectado à conta <strong>casadolevi</strong>) ou{' '}
            <code className="font-mono font-semibold">INSTAGRAM_ACCESS_TOKEN</code> (token oficial da
            API da Meta). Assim que conectado, qualquer nova foto ou Reels publicado no Instagram
            aparece automaticamente no site em até 5 minutos.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-[#171923] mb-1">
              Usuário do perfil (sem @)
            </label>
            <input
              type="text"
              maxLength={60}
              value={form.instagramHandle.replace(/^@+/, '')}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  instagramHandle: e.target.value.replace(/^@+/, ''),
                }))
              }
              placeholder="casadolevi"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF3E6] border border-[#171923]/15 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#171923] mb-1">URL do perfil</label>
            <input
              type="url"
              maxLength={300}
              value={form.instagramUrl}
              onChange={(e) => setForm((p) => ({ ...p, instagramUrl: e.target.value }))}
              placeholder="https://www.instagram.com/casadolevii/"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF3E6] border border-[#171923]/15 text-sm"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-[#171923]/10 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-[#171923]">
                Publicações manuais (alternativa quando a API Meta não estiver configurada)
              </p>
              <p className="text-xs text-[#171923]/65">
                Cadastre até 3 publicações reais com link original e foto/capa.
              </p>
            </div>
            {form.manualInstagramPosts.length < 3 && (
              <button
                type="button"
                onClick={addManualPost}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#171923] text-[#FFFDF8] text-xs font-bold hover:bg-[#276C79] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Adicionar publicação ({form.manualInstagramPosts.length}/3)
              </button>
            )}
          </div>

          {form.manualInstagramPosts.map((post, idx) => (
            <div
              key={post.id}
              className="p-4 rounded-xl bg-[#FAF3E6] border border-[#171923]/12 space-y-3"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-[#276C79]">Publicação #{idx + 1}</p>
                <button
                  type="button"
                  onClick={() => removeManualPost(idx)}
                  className="text-xs font-semibold text-[#F46B35] hover:underline cursor-pointer"
                >
                  Remover
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#171923] mb-1">
                    Link da publicação no Instagram *
                  </label>
                  <input
                    type="url"
                    value={post.permalink}
                    onChange={(e) => updateManualPost(idx, { permalink: e.target.value })}
                    placeholder="https://www.instagram.com/p/..."
                    className="w-full px-3 py-2 rounded-lg bg-[#FFFDF8] border border-[#171923]/15 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#171923] mb-1">Tipo</label>
                  <select
                    value={post.mediaType}
                    onChange={(e) =>
                      updateManualPost(idx, {
                        mediaType: e.target.value as ManualInstagramPost['mediaType'],
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#FFFDF8] border border-[#171923]/15 text-xs"
                  >
                    <option value="IMAGE">Foto</option>
                    <option value="CAROUSEL_ALBUM">Carrossel</option>
                    <option value="VIDEO">Reels / Vídeo</option>
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-bold text-[#171923] mb-1">
                    Capa / imagem (URL https:// ou enviar arquivo)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={
                        post.imageUrl.startsWith('data:image/') ? '(Imagem enviada)' : post.imageUrl
                      }
                      onChange={(e) => updateManualPost(idx, { imageUrl: e.target.value })}
                      placeholder="https://..."
                      className="flex-1 px-3 py-2 rounded-lg bg-[#FFFDF8] border border-[#171923]/15 text-xs"
                    />
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#FFBF27] text-[#171923] text-xs font-bold cursor-pointer">
                      <ImagePlus className="w-3.5 h-3.5" />
                      Enviar capa
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => handlePostImageUpload(idx, e)}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-bold text-[#171923] mb-1">
                    Legenda curta
                  </label>
                  <input
                    type="text"
                    maxLength={220}
                    value={post.caption}
                    onChange={(e) => updateManualPost(idx, { caption: e.target.value })}
                    placeholder="Resumo da publicação..."
                    className="w-full px-3 py-2 rounded-lg bg-[#FFFDF8] border border-[#171923]/15 text-xs"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#276C79] text-[#FFFDF8] text-sm font-bold hover:bg-[#1e5560] transition-colors cursor-pointer disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Salvando configurações...' : 'Salvar todas as configurações'}
        </button>
      </div>
    </form>
  );
};
