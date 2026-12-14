-- Acelera consultas diárias de cirurgias por Data_da_Cirurgia.
-- O índice anterior era composto por (paciente_id, Data_da_Cirurgia),
-- portanto não atendia de forma eficiente filtros que usam apenas a data.
CREATE INDEX IF NOT EXISTS cirurgias_data_cirurgia_idx
  ON public.cirurgias ("Data_da_Cirurgia");
