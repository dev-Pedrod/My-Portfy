# Constituição do My-Portfy

Princípios que toda spec, plano e implementação respeitam:

1. **Identidade própria**: claro, verde-menta `#A0F3D0`, navy
   `#101522`, Montserrat/Open Sans, pt-BR. Nada de tema dark genérico.
2. **Sem emoji no produto**, exceto nas reações (exceção aprovada em
   #372, restrita ao componente de reação). Ícones via react-icons.
3. **Performance**: leitura em projeção, sem N+1, keyset em listas;
   processamento pesado no cliente quando viável, sem custo
   desnecessário no servidor.
4. **Arquitetura**: monolito modular por bounded context; api em
   `controller/`/`request/`/`response/`, sem sufixo `Dto`, sem
   `Util`/`Utils`/`Helper`/`Manager`; teto de 250 linhas por arquivo
   de lógica (exceção só declarada); ArchUnit verde.
5. **Contrato estável em refatoração**: refatorar não muda
   comportamento nem contrato HTTP/JSON sem spec dizendo o contrário.
6. **Serial e verificado**: um item por vez; merge só com CI verde;
   verificar visualmente e de ponta a ponta (mobile incluído) antes
   de reportar pronto — mergeado não é sinônimo de verificado.
7. **Autoria**: commits conventional em inglês, sem co-author e sem
   atribuição de IA em commit, PR, issue ou código.
8. **Bug corrigido tem teste de regressão**: toda correção nasce, no
   mesmo PR, com o teste que reproduz o defeito — falha sem a
   correção, passa com ela — no nível do defeito (back, front ou
   E2E), referenciando a issue. Sem teste, o bug não está fechado.
