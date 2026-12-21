/**
 * `/products/<id>` → `/products?abrir=<id>`.
 *
 * A página do produto (15/12) saiu em 18/12 — o dono: "ficou lixo". Editar
 * voltou a ser o modal da lista; este redirecionamento mantém vivos os links
 * salvos, as abas abertas e os favoritos com o endereço antigo.
 */
import React from 'react';
import { Navigate, useParams } from 'react-router-dom';

export const AbrirProdutoNaLista: React.FC = () => {
  const { productId } = useParams();
  return <Navigate to={`..?abrir=${encodeURIComponent(productId ?? '')}`} relative="path" replace />;
};

export default AbrirProdutoNaLista;
