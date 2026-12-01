package br.com.ecodogpark.backend.service;

import br.com.ecodogpark.backend.dto.TutorDTO.request.*;
import br.com.ecodogpark.backend.dto.TutorDTO.response.*;
import br.com.ecodogpark.backend.entity.*;
import br.com.ecodogpark.backend.enums.DiaSemana;
import br.com.ecodogpark.backend.enums.TipoUsuario;
import br.com.ecodogpark.backend.exception.*;
import br.com.ecodogpark.backend.mapper.PetMapper;
import br.com.ecodogpark.backend.mapper.TutorMapper;
import br.com.ecodogpark.backend.repository.*;
import jakarta.transaction.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class TutorService {
    private final PetRepository petRepository;
    private final UsuarioRepository usuarioRepository;
    private final MedicacoesDoPetRepository medicacoesDoPetRepository;
    private final MedicacaoDoDiaRepository medicacaoDoDiaRepository;
    private final VacinasDoPetRepository vacinasDoPetRepository;
    private final AlergiasDoPetRepository alergiasDoPetRepository;
    private final AlergiasRepository alergiasRepository;
    private final VacinasRepository vacinasRepository;
    private final MedicacoesRepository medicacoesRepository;
    private final PasswordEncoder passwordEncoder;
    private final AgendamentoRepository agendamentoRepository;
    private final ContratoDiasSemanaRepository contratoDiasSemanaRepository;

    public TutorService(
            PetRepository petRepository,
            UsuarioRepository usuarioRepository,
            MedicacoesDoPetRepository medicacoesDoPetRepository,
            MedicacaoDoDiaRepository medicacaoDoDiaRepository,
            VacinasDoPetRepository vacinasDoPetRepository,
            AlergiasDoPetRepository alergiasDoPetRepository,
            AlergiasRepository alergiasRepository,
            VacinasRepository vacinasRepository,
            MedicacoesRepository medicacoesRepository,
            PasswordEncoder passwordEncoder,
            AgendamentoRepository agendamentoRepository,
            ContratoDiasSemanaRepository contratoDiasSemanaRepository
    ) {
        this.petRepository = petRepository;
        this.usuarioRepository = usuarioRepository;
        this.medicacoesDoPetRepository = medicacoesDoPetRepository;
        this.medicacaoDoDiaRepository = medicacaoDoDiaRepository;
        this.vacinasDoPetRepository = vacinasDoPetRepository;
        this.alergiasDoPetRepository = alergiasDoPetRepository;
        this.alergiasRepository = alergiasRepository;
        this.vacinasRepository = vacinasRepository;
        this.medicacoesRepository = medicacoesRepository;
        this.passwordEncoder = passwordEncoder;
        this.agendamentoRepository = agendamentoRepository;
        this.contratoDiasSemanaRepository = contratoDiasSemanaRepository;
    }

    public TutorCadastroResponse cadastrarTutor(CadastroTutorRequest usuarioRequest) {
        if (usuarioRepository.existsByEmail(usuarioRequest.email())) {
            throw new DadoJaCadastradoException("E-mail já cadastrado");
        }
        if (usuarioRepository.existsByCpf(usuarioRequest.cpf())) {
            throw new DadoJaCadastradoException("CPF já cadastrado");
        }
        UsuariosEntity tutor = TutorMapper.requestParaEntity(usuarioRequest);
        tutor.setSenha(passwordEncoder.encode(usuarioRequest.senha()));

        return TutorMapper.entityParaCadastroResponse(usuarioRepository.save(tutor));
    }

    public MeusDadosResponse buscarDados(UUID idTutor) {
        UsuariosEntity tutor = buscarTutor(idTutor);

        return TutorMapper.entityParaResponse(tutor);
    }

    @Transactional
    public MeusDadosResponse atualizarDados(UUID idTutor, AtualizarDadosRequest request) {
        UsuariosEntity tutor = buscarTutor(idTutor);

        if (usuarioRepository.existsByEmailAndIdUsuarioNot(request.email(), idTutor)) {
            throw new DadoJaCadastradoException("E-mail já cadastrado");
        }
        if (usuarioRepository.existsByCpfAndIdUsuarioNot(request.cpf(), idTutor)) {
            throw new DadoJaCadastradoException("CPF já cadastrado");
        }

        TutorMapper.atualizarEntity(tutor, request);

        usuarioRepository.save(tutor);

        return TutorMapper.entityParaResponse(tutor);
    }

    public void atualizarSenha(UUID idTutor, AtualizarSenhaRequest request) {
        UsuariosEntity tutor = buscarTutor(idTutor);

        if (!passwordEncoder.matches(request.senhaAtual(), tutor.getSenha())) {
            throw new DadoInvalidoException("Senha atual incorreta");
        }
        tutor.setSenha(passwordEncoder.encode(request.novaSenha()));

        usuarioRepository.save(tutor);
    }

    public List<AlergiaResponse> listarAlergias() {
        List<AlergiasEntity> alergiaCatalago = alergiasRepository.findAll();
        return alergiaCatalago.stream().map(TutorMapper::entityParaResponse).toList();
    }

    public List<MedicacaoResponse> listarMedicacoes() {
        List<MedicacoesEntity> medicacaoCatalogo = medicacoesRepository.findAll();
        return medicacaoCatalogo.stream().map(TutorMapper::entityParaResponse).toList();
    }

    public List<VacinaResponse> listarVacinas() {
        List<VacinasEntity> vacinaCatalogo = vacinasRepository.findAll();
        return vacinaCatalogo.stream().map(TutorMapper::entityParaResponse).toList();
    }

    @Transactional
    public CadastroPetResponse cadastrarNovoPet(CadastroPetRequest cadastroPetRequest, UUID idTutor) {
        UsuariosEntity tutor = buscarTutor(idTutor);

        if (petRepository.existsByFkUsuarioAndNome(tutor, cadastroPetRequest.nome())) throw new ConflitoAoCadastrarException("Pet já cadastrado");

        List<VacinasEntity> vacinasEncontradas = buscarVacinas(cadastroPetRequest);
        List<AlergiasEntity> alergiasEncontradas = buscarAlergias(cadastroPetRequest);
        List<MedicacoesEntity> medicacoesEncontradas = buscarMedicacoes(cadastroPetRequest);

        PetsEntity pet = PetMapper.requestParaEntity(cadastroPetRequest);
        pet.setFkUsuario(tutor);

        NovoPetResponse novoPet = PetMapper.entityParaPetResponse(petRepository.save(pet));

        List<VacinasDoPetEntity> vacinasParaSalvar = cadastroPetRequest.vacinasDoPet().stream()
                .map(vacinaRequest -> {
                    VacinasEntity vacina = vacinasEncontradas.stream()
                            .filter(item -> item.getIdVacinas().equals(vacinaRequest.idVacina())).findFirst()
                            .orElseThrow(() -> new VacinaNaoEncontradaException("Vacina não encontrada"));

                    return PetMapper.vacinasDoPetParaEntity(vacinaRequest, pet, vacina);
                }).toList();
        List<VacinaParaListaResponse> vacinasDoPet =
                vacinasDoPetRepository.saveAll(vacinasParaSalvar).stream()
                .map(PetMapper::entityParaVacinaParaLista).toList();

        List<AlergiasDoPetEntity> alergiasParaSalvar = cadastroPetRequest.alergiasDoPet().stream()
                .map(alergiaRequest -> {
                    AlergiasEntity alergia = alergiasEncontradas.stream()
                            .filter(item -> item.getIdAlergias().equals(alergiaRequest.idAlergia())).findFirst()
                            .orElseThrow(() -> new AlergiaNaoEncontradaException("Alergia não encontrada"));

                    return PetMapper.alergiaDoPetParaEntity(pet, alergia);
                }).toList();
        List<AlergiaParaListaResponse> alergiasDoPet = alergiasDoPetRepository.saveAll(alergiasParaSalvar).stream()
                .map(PetMapper::entityParaAlergiaParaLista).toList();

        List<MedicacoesDoPetEntity> medicacoesParaSalvar = cadastroPetRequest.medicacoesDoPet().stream()
                .map(medicacaoRequest -> {
                    MedicacoesEntity medicacao = medicacoesEncontradas.stream()
                            .filter(item -> item.getIdMedicacoes().equals(medicacaoRequest.idMedicacao())).findFirst()
                            .orElseThrow(() -> new MedicacaoNaoEncontradaException("Medicação não encontrada"));
                    return PetMapper.medicacoesDoPetParaEntity(medicacaoRequest, pet, medicacao);
                }).toList();
        List<MedicacaoParaListaResponse> medicacoesDoPet = medicacoesDoPetRepository.saveAll(medicacoesParaSalvar)
                .stream().map(PetMapper::entityParaMedicacaoParaLista).toList();

        return PetMapper.consolidarCadastroPet(novoPet, alergiasDoPet, medicacoesDoPet, vacinasDoPet);
    }

    public List<PetParaListaResponse> listarPets(UUID idTutor) {
        UsuariosEntity tutor = buscarTutor(idTutor);
        return petRepository.findByFkUsuario(tutor)
                .stream().map(PetMapper::entityParaPetParaLista).toList();
    }

    @Transactional
    public DetalhesPetResponse buscarDetalhesPet(UUID idTutor, UUID idPet) {
        UsuariosEntity tutor = buscarTutor(idTutor);
        PetsEntity pet = petRepository.findById(idPet)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Pet não encontrado"));
        if (!tutor.getIdUsuario().equals(pet.getFkUsuario().getIdUsuario())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Este pet não pertence ao tutor informado");
        }

        List<VacinaSaudeResponse> vacinas = vacinasDoPetRepository.findByPet(pet).stream()
                .map(PetMapper::entityParaVacinaSaude).toList();
        List<MedicacaoSaudeResponse> medicacoes = medicacoesDoPetRepository.findByFkPet(pet).stream()
                .map(PetMapper::entityParaMedicacaoSaude).toList();
        List<AlergiaResponse> alergias = alergiasDoPetRepository.findByPet(pet).stream()
                .map(item -> TutorMapper.entityParaResponse(item.getAlergia())).toList();

        return new DetalhesPetResponse(pet.getIdPet(), tutor.getIdUsuario(), pet.getNome(),
                pet.getRaca(), pet.getSexo(), pet.getCastrado(), pet.getDataNascimento(),
                pet.getObservacao(), pet.getRelacaoComOutros(), pet.getVeterinario(),
                pet.getTelefoneVeterinario(), pet.getConvenio(), pet.getFotoUrl(),
                vacinas, medicacoes, alergias);
    }

    @Transactional
    public CadastroPetResponse atualizarDadosPet(UUID idTutor, UUID idPet, CadastroPetRequest cadastroPetRequest) {
        UsuariosEntity tutor = buscarTutor(idTutor);

        PetsEntity pet = petRepository.findById(idPet)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Pet não encontrado"));

        if (!pet.getFkUsuario().getIdUsuario().equals(tutor.getIdUsuario()))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Este pet não pertence ao tutor informado");
        if (petRepository.existsByFkUsuarioAndNomeAndIdPetNot(tutor, cadastroPetRequest.nome(), idPet))
            throw new ConflitoAoCadastrarException("Pet já cadastrado");

        List<AlergiasEntity> alergiasEncontradas = buscarAlergias(cadastroPetRequest);
        List<VacinasEntity> vacinasEncontradas = buscarVacinas(cadastroPetRequest);
        List<MedicacoesEntity> medicacoesEncontradas = buscarMedicacoes(cadastroPetRequest);
        PetMapper.AtualizarEntity(pet, cadastroPetRequest);

        PetsEntity petSalvo = petRepository.save(pet);
        NovoPetResponse petAtualizado = PetMapper.entityParaPetResponse(petSalvo);
        List<AlergiaParaListaResponse> alergias = sincronizarAlergias(cadastroPetRequest, petSalvo, alergiasEncontradas);
        List<VacinaParaListaResponse> vacinas = sincronizarVacinas(cadastroPetRequest, petSalvo, vacinasEncontradas);
        List<MedicacaoParaListaResponse> medicacoes = sincronizarMedicacoes(cadastroPetRequest, petSalvo, medicacoesEncontradas);

        return PetMapper.consolidarCadastroPet(petAtualizado, alergias, medicacoes, vacinas);
    }

    @Transactional
    public void excluir(UUID idTutor, UUID idPet) {
        UsuariosEntity tutor = buscarTutor(idTutor);
        if (!petRepository.existsByIdPetAndFkUsuario(idPet, tutor)) {
            throw new DadosDivergentesException("ID do pet não pertence ao ID do tutor informado");
        }
        petRepository.deleteById(idPet);
    }

    public List<MeusAgendamentosResponse> buscarAgendamentos(UUID idTutor) {
        List<AgendamentosEntity> agendamentos = agendamentoRepository.buscarAgendamentosDoTutor(idTutor);
        if (agendamentos.isEmpty()) {
            return List.of();
        }

        Map<String, List<AgendamentosEntity>> grupos = agendamentos.stream()
                .collect(Collectors.groupingBy(
                        a -> a.getFkPet().getIdPet() + "_" + a.getServico(),
                        LinkedHashMap::new,
                        Collectors.toList()
                ));

        List<MeusAgendamentosResponse> respostas = new ArrayList<>();

        for(List<AgendamentosEntity> grupo : grupos.values()) {
            AgendamentosEntity primeiro = grupo.get(0);
            PetsEntity pet = primeiro.getFkPet();
            String servico = primeiro.getServico();
            List<LocalDate> diasAgendados = grupo.stream()
                    .map(a -> a.getDataEntrada().toLocalDate()).distinct().toList();
            Integer quantidadeDias;
            List<DiaSemana> diasDaSemana = null;

            if ("CRECHE".equals(servico)) {
                diasDaSemana = contratoDiasSemanaRepository.buscarDiasDaSemanaCrechePorPet(pet.getIdPet());
                quantidadeDias = diasAgendados.size();
            } else {
                quantidadeDias = diasAgendados.size();
            }

            respostas.add(TutorMapper.paraAgendamentosResponse(
                    pet.getIdPet(), pet.getNome(), servico, quantidadeDias, diasDaSemana, diasAgendados
            ));
        }
        return respostas;
    }

    public AlergiaResponse cadastrarNovaAlergia(AlergiaRequest request) {
        String nomeFormatado = normalizarEspacos(request.nome());
        if (alergiasRepository.existsByDescricaoIgnoreCase(nomeFormatado)) {
            throw new DadoJaCadastradoException("Alergia já existe");
        }
        AlergiasEntity alergia = TutorMapper.requestParaEntity(request);
        alergia.setDescricao(nomeFormatado);

        return TutorMapper.entityParaResponse(alergiasRepository.save(alergia));
    }

    public MedicacaoResponse cadastrarNovaMedicacao(MedicacaoRequest request) {
        String nomeFormatado = normalizarEspacos(request.nome());
        if (medicacoesRepository.existsByNomeIgnoreCase(nomeFormatado)) {
            throw new DadoJaCadastradoException("Medicamento já existe");
        }
        MedicacoesEntity medicacao = TutorMapper.requestParaEntity(request);
        medicacao.setNome(nomeFormatado);

        return TutorMapper.entityParaResponse(medicacoesRepository.save(medicacao));
    }

    public VacinaResponse cadastrarNovaVacina(VacinaRequest request) {
        String nomeFormatado = normalizarEspacos(request.nome());
        if (vacinasRepository.existsByNomeIgnoreCase(nomeFormatado)) {
            throw new DadoJaCadastradoException("Vacina já existe");
        }
        VacinasEntity vacina = TutorMapper.requestParaEntity(request);
        vacina.setNome(nomeFormatado);

        return TutorMapper.entityParaResponse(vacinasRepository.save(vacina));
    }

    private UsuariosEntity buscarTutor(UUID idTutor) {
        UsuariosEntity tutor = usuarioRepository.findById(idTutor)
                .orElseThrow(() -> new TutorNaoEncontradoException("Tutor não encontrado"));

        if (tutor.getTipo() != TipoUsuario.TUTOR) {
            throw new TipoUsuarioInvalidoException("O usuário informado não é um Tutor");
        }
        return tutor;
    }

    private List<AlergiasEntity> buscarAlergias(CadastroPetRequest request) {
        List<Integer> ids = request.alergiasDoPet().stream()
                .map(CadastroAlergiaPetRequest::idAlergia)
                .toList();

        validarIdsDuplicados(ids);

        List<AlergiasEntity> alergias = alergiasRepository.findAllById(ids);
        if (alergias.size() != ids.size()) {
            throw new AlergiaNaoEncontradaException("Uma ou mais alergias não foram encontradas");
        }

        return alergias;
    }

    private List<VacinasEntity> buscarVacinas(CadastroPetRequest request) {
        List<Integer> ids = request.vacinasDoPet().stream()
                .map(CadastroVacinaPetRequest::idVacina)
                .toList();

        validarIdsDuplicados(ids);

        List<VacinasEntity> vacinas = vacinasRepository.findAllById(ids);
        if (vacinas.size() != ids.size()) {
            throw new VacinaNaoEncontradaException("Uma ou mais vacinas não foram encontradas");
        }

        return vacinas;
    }

    private List<MedicacoesEntity> buscarMedicacoes(CadastroPetRequest request) {
        List<Long> ids = request.medicacoesDoPet().stream()
                .map(CadastroMedicacaoPetRequest::idMedicacao)
                .toList();

        validarIdsDuplicados(ids);

        List<MedicacoesEntity> medicacoes = medicacoesRepository.findAllById(ids);
        if (medicacoes.size() != ids.size()) {
            throw new MedicacaoNaoEncontradaException("Uma ou mais medicações não forma encontradas");
        }

        return medicacoes;
    }

    private List<AlergiaParaListaResponse> sincronizarAlergias(CadastroPetRequest request, PetsEntity pet, List<AlergiasEntity> alergiasEncontradas) {
        List<AlergiasDoPetEntity> atuais = alergiasDoPetRepository.findByPet(pet);
        Set<Integer> idsSolicitados = request.alergiasDoPet().stream()
                .map(CadastroAlergiaPetRequest::idAlergia)
                .collect(Collectors.toSet());
        List<AlergiasDoPetEntity> removidas = atuais.stream()
                .filter(item -> !idsSolicitados.contains(item.getAlergia().getIdAlergias()))
                .toList();
        if (!removidas.isEmpty()) alergiasDoPetRepository.deleteAll(removidas);

        List<AlergiasDoPetEntity> paraSalvar = atuais.stream()
                .filter(item -> idsSolicitados.contains(item.getAlergia().getIdAlergias()))
                .collect(Collectors.toCollection(ArrayList::new));

        request.alergiasDoPet().forEach(alergiaRequest -> {
            boolean jaAssociada = paraSalvar.stream().anyMatch(item -> item.getAlergia().getIdAlergias().equals(alergiaRequest.idAlergia()));

            if (!jaAssociada) {
                AlergiasEntity alergia = alergiasEncontradas.stream()
                        .filter(item -> item.getIdAlergias().equals(alergiaRequest.idAlergia())).findFirst()
                        .orElseThrow();

                paraSalvar.add(PetMapper.alergiaDoPetParaEntity(pet, alergia));
            }
        });
        return alergiasDoPetRepository.saveAll(paraSalvar).stream()
                .map(PetMapper::entityParaAlergiaParaLista).toList();
    }

    private List<VacinaParaListaResponse> sincronizarVacinas(CadastroPetRequest request, PetsEntity pet, List<VacinasEntity> vacinasEncontradas) {
        List<VacinasDoPetEntity> atuais = vacinasDoPetRepository.findByPet(pet);
        Set<Integer> idsSolicitados = request.vacinasDoPet().stream()
                .map(CadastroVacinaPetRequest::idVacina)
                .collect(Collectors.toSet());
        List<VacinasDoPetEntity> removidas = atuais.stream()
                .filter(item -> !idsSolicitados.contains(item.getVacina().getIdVacinas()))
                .toList();
        if (!removidas.isEmpty()) vacinasDoPetRepository.deleteAll(removidas);

        List<VacinasDoPetEntity> paraSalvar = atuais.stream()
                .filter(item -> idsSolicitados.contains(item.getVacina().getIdVacinas()))
                .collect(Collectors.toCollection(ArrayList::new));

        request.vacinasDoPet().forEach(vacinaRequest -> {
            VacinasDoPetEntity existente = paraSalvar.stream()
                    .filter(item -> item.getVacina().getIdVacinas().equals(vacinaRequest.idVacina())).findFirst()
                    .orElse(null);

            if (existente != null) {
                PetMapper.atualizarVacina(vacinaRequest, existente);
            } else {
                VacinasEntity vacina = vacinasEncontradas.stream()
                        .filter(item -> item.getIdVacinas().equals(vacinaRequest.idVacina())).findFirst()
                        .orElseThrow();

                paraSalvar.add(PetMapper.vacinasDoPetParaEntity(vacinaRequest, pet, vacina));
            }
        });
        return vacinasDoPetRepository.saveAll(paraSalvar).stream()
                .map(PetMapper::entityParaVacinaParaLista).toList();
    }

    private List<MedicacaoParaListaResponse> sincronizarMedicacoes(CadastroPetRequest request, PetsEntity pet, List<MedicacoesEntity> medicacoesEncontradas) {
        List<MedicacoesDoPetEntity> atuais = medicacoesDoPetRepository.findByFkPet(pet);
        Set<Long> idsSolicitados = request.medicacoesDoPet().stream()
                .map(CadastroMedicacaoPetRequest::idMedicacao)
                .collect(Collectors.toSet());
        List<MedicacoesDoPetEntity> paraSalvar = new ArrayList<>();
        List<MedicacoesDoPetEntity> removidas = new ArrayList<>();
        atuais.stream()
                .filter(item -> !idsSolicitados.contains(item.getFkMedicacao().getIdMedicacoes()))
                .forEach(item -> {
                    // Preserve the association when daily records refer to it, so the pet's diary remains intact.
                    if (medicacaoDoDiaRepository.existsByFkMedicacaoDoPet_IdMedicacaoDoPet(item.getIdMedicacaoDoPet())) {
                        item.setEmUso(false);
                        paraSalvar.add(item);
                    } else {
                        removidas.add(item);
                    }
                });
        if (!removidas.isEmpty()) medicacoesDoPetRepository.deleteAll(removidas);
        atuais.stream()
                .filter(item -> idsSolicitados.contains(item.getFkMedicacao().getIdMedicacoes()))
                .forEach(paraSalvar::add);

        request.medicacoesDoPet().forEach(medicacaoRequest -> {
            MedicacoesDoPetEntity existente = paraSalvar.stream()
                    .filter(item -> item.getFkMedicacao().getIdMedicacoes().equals(medicacaoRequest.idMedicacao())).findFirst()
                    .orElse(null);

            if (existente != null) {
                PetMapper.atualizarMedicacao(medicacaoRequest, existente);
            } else {
                MedicacoesEntity medicacao = medicacoesEncontradas.stream()
                        .filter(item -> item.getIdMedicacoes().equals(medicacaoRequest.idMedicacao())).findFirst()
                        .orElseThrow();

                paraSalvar.add(PetMapper.medicacoesDoPetParaEntity(medicacaoRequest, pet, medicacao));
            }
        });
        return medicacoesDoPetRepository.saveAll(paraSalvar).stream()
                .map(PetMapper::entityParaMedicacaoParaLista).toList();
    }

    private String normalizarEspacos(String nome) {
        return nome.trim()
                .replaceAll("\\s+", " ");
    }

    private void validarIdsDuplicados(List<?> ids) {
        if (ids.size() != new HashSet<>(ids).size()) {
            throw new ConflitoAoCadastrarException("A lista contém IDs duplicados");
        }
    }

}
