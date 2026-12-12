import React, { useEffect, useState } from 'react';
import { ImagePlus, Save, Search, Trash2, X } from 'lucide-react';
import { saveProductAdmin, type ProductInput } from '../../lib/firestoreService';
import type { Category, Product, ProductStatus } from '../../lib/types';
import { compressImageFileToDataUrl, isSafeExternalHttpsUrl } from '../../lib/validation';

interface ProductFormModalProps {
  open: boolean;
  editingProduct: Product | null;
  categories: Category[];
  nextDisplayOrder: number;
  actorUid: string;
  actorEmail: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  open,
  editingProduct,
  categories,
  nextDisplayOrder,
  actorUid,
  actorEmail,
  onClose,
  onSaved,
}) => {
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [color, setColor] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [estimatedPrice, setEstimatedPrice] = useState('');
  const [mercadoLivreUrl, setMercadoLivreUrl] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [specs, setSpecs] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<ProductStatus>('available');
  const [displayOrder, setDisplayOrder] = useState('1');
  const [uploadingImg, setUploadingImg] = useState(false);
  const [fetchingPreview, setFetchingPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    if (editingProduct) {
      setName(editingProduct.name);
      setBrand(editingProduct.brand);
      setModel(editingProduct.model);
      setColor(editingProduct.color);
      setCategoryId(editingProduct.categoryId || categories[0]?.id || 'outros');
      setEstimatedPrice(
        editingProduct.estimatedPrice !== null ? String(editingProduct.estimatedPrice) : ''
      );
      setMercadoLivreUrl(editingProduct.mercadoLivreUrl);
      setImageUrl(editingProduct.imageUrl);
      setSpecs(editingProduct.specs);
      setDescription(editingProduct.description);
      setStatus(editingProduct.status);
      setDisplayOrder(String(editingProduct.displayOrder ?? 1));
    } else {
      setName('');
      setBrand('');
      setModel('');
      setColor('');
      setCategoryId(categories[0]?.id || 'cozinha-e-eletrodomesticos');
      setEstimatedPrice('');
      setMercadoLivreUrl('');
      setImageUrl('');
      setSpecs('');
      setDescription('');
      setStatus('available');
      setDisplayOrder(String(nextDisplayOrder));
    }
  }, [open, editingProduct, categories, nextDisplayOrder]);

  if (!open) return null;

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    setErrorMsg(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 760);
      setImageUrl(dataUrl);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao processar imagem.');
    } finally {
      setUploadingImg(false);
      e.target.value = '';
    }
  };

  const handleFetchMeliPreview = async () => {
    const raw = mercadoLivreUrl.trim();
    if (!raw || !isSafeExternalHttpsUrl(raw)) {
      setErrorMsg('Cole um link https:// válido do Mercado Livre ou meli.la primeiro.');
      return;
    }
    setFetchingPreview(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/meli-preview?url=${encodeURIComponent(raw)}`);
      const data = (await res.json()) as {
        ok?: boolean;
        title?: string;
        price?: number | null;
        imageUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Não foi possível ler os dados deste anúncio.');
        return;
      }
      if (data.title && !name.trim()) setName(data.title);
      if (typeof data.price === 'number' && !estimatedPrice.trim()) {
        setEstimatedPrice(String(data.price));
      }
      if (data.imageUrl && !imageUrl.trim()) setImageUrl(data.imageUrl);
    } catch {
      setErrorMsg('Erro ao consultar dados do anúncio.');
    } finally {
      setFetchingPreview(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!name.trim()) {
      setErrorMsg('Informe o nome do produto.');
      return;
    }
    if (!categoryId) {
      setErrorMsg('Selecione uma categoria (inicialize as categorias se necessário).');
      return;
    }
    if (mercadoLivreUrl.trim() && !isSafeExternalHttpsUrl(mercadoLivreUrl.trim())) {
      setErrorMsg('O link do Mercado Livre precisa começar com https://');
      return;
    }

    const parsedPrice =
      estimatedPrice.trim() === ''
        ? null
        : Number(estimatedPrice.replace(',', '.').replace(/[^\d.]/g, ''));

    if (parsedPrice !== null && (Number.isNaN(parsedPrice) || parsedPrice < 0)) {
      setErrorMsg('Preço estimado inválido.');
      return;
    }

    const input: ProductInput = {
      id: editingProduct?.id,
      name: name.trim(),
      brand: brand.trim(),
      model: model.trim(),
      color: color.trim(),
      specs: specs.trim(),
      description: description.trim(),
      imageUrl: imageUrl.trim(),
      categoryId,
      estimatedPrice: parsedPrice,
      mercadoLivreUrl: mercadoLivreUrl.trim(),
      status,
      displayOrder: Math.max(0, Number(displayOrder) || 0),
      isDemo: false,
    };

    setSaving(true);
    try {
      await saveProductAdmin(input, actorUid, actorEmail);
      onSaved(
        editingProduct
          ? `Produto "${input.name}" atualizado com sucesso!`
          : `Produto "${input.name}" cadastrado com sucesso!`
      );
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao salvar produto.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#171923]/65 backdrop-blur-xs overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-form-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#FFFDF8] rounded-2xl border border-[#171923]/15 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 bg-[#FAF3E6] border-b border-[#171923]/10">
          <h2 id="product-form-title" className="font-display text-lg font-extrabold text-[#171923]">
            {editingProduct ? 'Editar produto' : 'Cadastrar novo presente'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar formulário"
            className="w-9 h-9 rounded-xl inline-flex items-center justify-center text-[#171923]/70 hover:bg-[#171923]/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl bg-[#F46B35]/12 border border-[#F46B35]/35 px-4 py-3 text-xs text-[#9c2f06] font-medium"
            >
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-[#171923] mb-1">
                Nome do produto *
              </label>
              <input
                type="text"
                required
                maxLength={140}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: Air Fryer Digital 5L"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFDF8] border border-[#171923]/20 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#171923] mb-1">Marca</label>
              <input
                type="text"
                maxLength={100}
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="Ex.: Mondial, Electrolux..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFDF8] border border-[#171923]/20 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#171923] mb-1">Modelo exato</label>
              <input
                type="text"
                maxLength={120}
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="Ex.: AFN-50-BI 127V"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFDF8] border border-[#171923]/20 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#171923] mb-1">Cor</label>
              <input
                type="text"
                maxLength={60}
                value={color}
                onChange={(e) => setColor(e.target.value)}
                placeholder="Ex.: Preto com Inox"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFDF8] border border-[#171923]/20 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#171923] mb-1">Categoria *</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFDF8] border border-[#171923]/20 text-sm"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#171923] mb-1">
                Preço estimado (R$, opcional)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="1000000"
                value={estimatedPrice}
                onChange={(e) => setEstimatedPrice(e.target.value)}
                placeholder="Ex.: 399.90"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFDF8] border border-[#171923]/20 text-sm font-mono tabular-nums"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#171923] mb-1">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ProductStatus)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FFFDF8] border border-[#171923]/20 text-sm"
                >
                  <option value="available">Disponível</option>
                  <option value="reserved">Reservado</option>
                  <option value="received">Já ganhei</option>
                  <option value="archived">Arquivado</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#171923] mb-1">Ordem</label>
                <input
                  type="number"
                  min="0"
                  max="100000"
                  value={displayOrder}
                  onChange={(e) => setDisplayOrder(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FFFDF8] border border-[#171923]/20 text-sm font-mono tabular-nums"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-[#171923] mb-1">
                Link do Mercado Livre (normal ou link de afiliado)
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  maxLength={2000}
                  value={mercadoLivreUrl}
                  onChange={(e) => setMercadoLivreUrl(e.target.value)}
                  placeholder="https://meli.la/... ou https://mercadolivre.com.br/..."
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#FFFDF8] border border-[#171923]/20 text-sm"
                />
                <button
                  type="button"
                  disabled={fetchingPreview || !mercadoLivreUrl.trim()}
                  onClick={handleFetchMeliPreview}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#171923] text-[#FFFDF8] text-xs font-bold hover:bg-[#276C79] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  <Search className="w-3.5 h-3.5" />
                  {fetchingPreview ? 'Buscando...' : 'Buscar dados'}
                </button>
              </div>
            </div>

            {/* Image upload OR HTTPS URL */}
            <div className="sm:col-span-2 space-y-2">
              <label className="block text-xs font-bold text-[#171923]">
                Fotografia do produto (envie um arquivo ou cole uma URL https://)
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={imageUrl.startsWith('data:image/') ? '(Imagem enviada do dispositivo)' : imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://... ou clique em Enviar foto"
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#FFFDF8] border border-[#171923]/20 text-sm"
                />
                <label className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#FFBF27] text-[#171923] text-xs font-bold hover:bg-[#f0b018] transition-colors cursor-pointer whitespace-nowrap shrink-0">
                  <ImagePlus className="w-4 h-4" />
                  {uploadingImg ? 'Otimizando...' : 'Enviar foto'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>
                {imageUrl && (
                  <button
                    type="button"
                    onClick={() => setImageUrl('')}
                    aria-label="Remover imagem"
                    className="inline-flex items-center justify-center px-3 py-2.5 rounded-xl border border-[#171923]/15 text-[#171923]/70 hover:text-[#F46B35] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              {imageUrl && (
                <div className="mt-2 w-36 aspect-[4/3] rounded-xl overflow-hidden border border-[#171923]/15 bg-[#FAF3E6]">
                  <img
                    src={imageUrl}
                    alt="Prévia do produto"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-[#171923] mb-1">
                Especificações técnicas (voltagem, medidas, capacidade, material...)
              </label>
              <textarea
                rows={3}
                maxLength={1200}
                value={specs}
                onChange={(e) => setSpecs(e.target.value)}
                placeholder="Ex.: Voltagem 127V, capacidade 5 litros, cesto quadrado removível."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFDF8] border border-[#171923]/20 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-[#171923] mb-1">
                Descrição amigável para amigos e familiares
              </label>
              <textarea
                rows={2}
                maxLength={1500}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ex.: Vai salvar meus jantares na vida adulta!"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFDF8] border border-[#171923]/20 text-sm"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#171923]/10">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-[#171923]/15 text-sm font-semibold text-[#171923] hover:bg-[#FAF3E6] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || uploadingImg}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#276C79] text-[#FFFDF8] text-sm font-bold hover:bg-[#1e5560] transition-colors cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Salvando...' : editingProduct ? 'Salvar alterações' : 'Cadastrar produto'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
