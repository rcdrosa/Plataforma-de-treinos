-- APAGA TUDO da nuvem (documentos, versões e histórico). NÃO rode sem o OK do Vinicius.
-- Atenção: cada navegador guarda uma cópia local e o app reenvia o que falta na nuvem.
-- Depois de rodar isto, limpe também os dados do site em cada aparelho (ou use janela anônima),
-- senão os dados antigos voltam para a nuvem.
-- Os relatos de erro (terra_relatos_erro) NÃO são apagados aqui de propósito.
begin;
delete from public.workout_history_entries;
delete from public.app_document_versions;
delete from public.app_documents;
commit;
