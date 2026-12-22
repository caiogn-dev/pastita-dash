/**
 * LoginPage - Entrada premium dark luxe (carvão + ouro)
 */
import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { Button, Input, Card } from '../../components/common';
import { authService, getErrorMessage, setAuthToken } from '../../services';
import { useAuthStore } from '../../stores/authStore';
import { caminhoPublico } from '../../utils/caminhoPublico';

const EASE = [0.22, 1, 0.36, 1] as const;

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { setAuth } = useAuthStore();
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const response = await authService.login(formData.email, formData.password);
      setAuth(response.token, {
        id: response.user_id,
        email: response.email,
        first_name: response.first_name,
        last_name: response.last_name,
      });
      setAuthToken(response.token);
      toast.success('Login realizado com sucesso!');
      const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || '/';
      navigate(from, { replace: true });
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    // `dark` força os tokens escuros nesta tela — entrada é um momento de marca.
    // 14/12 ("Passe"): fundo grafite liso, sem halo dourado nem vinheta. A marca
    // é o logo e o nome; o brilho em volta só competia com eles.
    <div className="dark relative min-h-screen flex items-center justify-center bg-canvas p-4">
      <div className="relative flex w-full max-w-md flex-col gap-8">
        {/* Logo + wordmark */}
        <div className="flex flex-col items-center">
          {/* 22/12 marca final: o Dex acenando + o wordmark claro. */}
          <motion.img
            src={caminhoPublico('dex/oi.webp')}
            alt=""
            width={547}
            height={519}
            className="h-32 w-auto object-contain"
            initial={{ opacity: 0, scale: 0.82, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.8, ease: EASE }}
          />
          <motion.img
            src={caminhoPublico('brand/wordmark-claro.svg')}
            alt="cardapidex"
            width={185}
            height={40}
            className="mt-5 h-10 w-auto"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: EASE, delay: 0.18 }}
          />
        </div>

        {/* Formulário */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: EASE, delay: 0.42 }}
        >
          <Card variant="default" size="lg">
            <form onSubmit={handleSubmit}>
              <div className="flex flex-col gap-6">
                <Input
                  label="E-mail ou celular"
                  type="text"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="Seu e-mail ou celular com DDD"
                  autoComplete="username"
                />

                <Input
                  label="Senha"
                  type="password"
                  required
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  placeholder="Digite sua senha"
                  autoComplete="current-password"
                />

                <Button type="submit" width="full" isLoading={isLoading} size="lg">
                  Entrar
                </Button>
              </div>
            </form>
          </Card>
        </motion.div>

      </div>
    </div>
  );
};

export default LoginPage;
