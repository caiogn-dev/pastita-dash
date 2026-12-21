/**
 * Input Component — fonte única (superset)
 * Design painel Cardapidex: tokens de superfície/borda, cantos retos, foco brand.
 *
 * Suporta:
 * - InputHTMLAttributes nativos.
 * - label, error (texto + borda danger), helperText/hint.
 * - leftElement/rightElement (e aliases leftIcon/rightIcon).
 * - leftAddon/rightAddon.
 */
import React, { forwardRef, useId, useState } from 'react';
import { cn } from '../../utils/cn';

export interface InputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label?: string;
  error?: string;
  /** Texto auxiliar (sob o input). Alias: hint. */
  helperText?: string;
  hint?: string;
  size?: 'sm' | 'md' | 'lg';
  /** Elemento à esquerda (ícone). Alias: leftIcon. */
  leftElement?: React.ReactNode;
  /** Elemento à direita (ícone). Alias: rightIcon. */
  rightElement?: React.ReactNode;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  leftAddon?: React.ReactNode;
  rightAddon?: React.ReactNode;
}

const sizes = {
  // Mesma escala de altura do Button — ver o porquê lá.
  sm: 'h-8 px-3 text-sm',
  md: 'h-10 px-4 text-sm',
  lg: 'h-12 px-4 text-base',
};

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      label,
      error,
      helperText,
      hint,
      size = 'md',
      leftElement,
      rightElement,
      leftIcon,
      rightIcon,
      leftAddon,
      rightAddon,
      disabled,
      id,
      ...props
    },
    ref
  ) => {
    const [focused, setFocused] = useState(false);
    // useId e não Math.random: o id sorteado mudava a cada renderização, e o
    // rótulo apontava para um campo que já não existia.
    const idGerado = useId();
    const inputId = id || idGerado;
    const left = leftElement ?? leftIcon;
    const right = rightElement ?? rightIcon;
    const helper = helperText ?? hint;

    return (
      <div className="space-y-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className={cn(
              'block text-sm font-medium transition-colors duration-200',
              focused ? 'text-brand-ink' : 'text-fg-token',
              error && 'text-danger-500'
            )}
          >
            {label}
          </label>
        )}

        <div className="relative flex">
          {leftAddon && (
            <span className="inline-flex items-center px-3 rounded-l-md border border-r-0 border-border-input bg-surface-2 text-fg-muted-token text-sm">
              {leftAddon}
            </span>
          )}

          <div className="relative flex-1">
            {left && (
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <span
                  className={cn(
                    'text-fg-muted-token transition-colors',
                    focused && 'text-brand-ink',
                    error && 'text-danger-500'
                  )}
                >
                  {left}
                </span>
              </div>
            )}

            <input
              ref={ref}
              id={inputId}
              disabled={disabled}
              onFocus={(e) => {
                setFocused(true);
                props.onFocus?.(e);
              }}
              onBlur={(e) => {
                setFocused(false);
                props.onBlur?.(e);
              }}
              className={cn(
                // Base
                'w-full bg-surface',
                // border-border-input e nao border-token: o limite de um campo
                // PRECISA ser percebido (WCAG 1.4.11, 3:1). A --border decorativa
                // da 1,38:1.
                // A classe e `border-border-input` porque a CHAVE de cor no
                // tailwind.config chama-se `border-input` — pedir `border-input`
                // nao gera nada e o campo caia no cinza padrao do Tailwind, ou
                // seja: o contraste testado em contraste.test.ts nunca chegava
                // a tela, em 55 arquivos que usam este componente.
                'border border-border-input',
                'text-fg-token placeholder-fg-muted-token',
                'transition-all duration-200 ease-out',

                // Foco
                'focus:outline-none focus:ring-2 focus:ring-brand focus:border-brand',

                // Erro
                error && 'border-danger-500 focus:ring-danger-500 focus:border-danger-500',

                // Disabled
                disabled && 'opacity-60 cursor-not-allowed bg-surface-2',

                // Tamanho
                sizes[size],

                // Cantos retos (com addons)
                leftAddon ? 'rounded-l-none' : 'rounded-l-md',
                rightAddon ? 'rounded-r-none' : 'rounded-r-md',

                // Padding p/ ícones
                left && 'pl-10',
                right && 'pr-10',

                className
              )}
              {...props}
            />

            {right && (
              <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                <span
                  className={cn(
                    'text-fg-muted-token transition-colors',
                    focused && 'text-brand-ink',
                    error && 'text-danger-500'
                  )}
                >
                  {right}
                </span>
              </div>
            )}
          </div>

          {rightAddon && (
            <span className="inline-flex items-center px-3 rounded-r-md border border-l-0 border-border-token bg-surface-2 text-fg-muted-token text-sm">
              {rightAddon}
            </span>
          )}
        </div>

        {(error || helper) && (
          <p
            className={cn(
              'text-xs transition-colors',
              error ? 'text-danger-500' : 'text-fg-muted-token'
            )}
          >
            {error || helper}
          </p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';

// Search Input with animation
export interface SearchInputProps extends Omit<InputProps, 'leftIcon'> {
  onSearch?: (value: string) => void;
  loading?: boolean;
}

export const SearchInput = forwardRef<HTMLInputElement, SearchInputProps>(
  ({ className, onSearch, loading, value, onChange, ...props }, ref) => {
    // Controlado quando o chamador manda `value`; sozinho quando não manda.
    //
    // A versão anterior guardava o texto num useState interno e ignorava o
    // `value` de fora. Toda lista do painel quer a busca filtrando enquanto
    // se digita, com o texto vivendo no estado da PÁGINA — porque ele também
    // vai para a URL, para o debounce e para a chamada da API. Um campo que
    // não deixa o chamador ser dono do valor não serve para esse caso, e foi
    // por isso que oito telas redesenharam a lupa com um input atrás.
    const [interno, setInterno] = useState('');
    const controlado = value !== undefined;
    const texto = controlado ? String(value) : interno;

    const mudar = (novoTexto: string) => {
      if (!controlado) setInterno(novoTexto);
      onChange?.({
        target: { value: novoTexto },
      } as React.ChangeEvent<HTMLInputElement>);
    };

    return (
      <Input
        ref={ref}
        type="search"
        value={texto}
        onChange={(e) => mudar(e.target.value)}
        onKeyDown={(e) => {
          // `texto`, não o estado interno: com o campo controlado, o estado
          // interno fica sempre vazio e o Enter buscava por nada.
          if (e.key === 'Enter') onSearch?.(texto);
          props.onKeyDown?.(e);
        }}
        leftIcon={
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        }
        rightIcon={
          loading ? (
            <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
          ) : texto ? (
            <button
              type="button"
              // Sem nome acessível, o X era um botão anônimo no meio da tela.
              aria-label="Limpar busca"
              onClick={() => mudar('')}
              className="cursor-pointer hover:text-fg-token"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          ) : undefined
        }
        placeholder="Buscar..."
        className={className}
        {...props}
      />
    );
  }
);

SearchInput.displayName = 'SearchInput';

export default Input;
