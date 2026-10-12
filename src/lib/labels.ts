export const STATUS_LABEL = { PAID: "Pago", PENDING: "Pendente", CANCELED: "Cancelado" } as const;
export const TYPE_LABEL = { INCOME: "Entrada", EXPENSE: "Saida" } as const;
export const PARTY_LABEL = { CUSTOMER: "Cliente", SUPPLIER: "Fornecedor", BOTH: "Cliente e fornecedor" } as const;

export const INCOME_CATEGORIES = ["Venda de produto", "Prestacao de servico", "Outras receitas"];
export const EXPENSE_CATEGORIES = [
  "Compra de mercadoria",
  "DAS MEI",
  "Aluguel",
  "Energia / Agua / Internet",
  "Transporte",
  "Marketing",
  "Taxas e tarifas",
  "Pro-labore / Retirada",
  "Outras despesas",
];
export const PAYMENT_METHODS = ["Pix", "Dinheiro", "Cartao de debito", "Cartao de credito", "Boleto", "Transferencia"];
