package br.com.ecodogpark.backend.service;

import br.com.ecodogpark.backend.dto.FeedMonitorDTO.*;
import br.com.ecodogpark.backend.dto.TutorDTO.response.NovoPetResponse;
import br.com.ecodogpark.backend.dto.UsuarioDTO.UsuarioResponse;
import br.com.ecodogpark.backend.entity.*;
import br.com.ecodogpark.backend.enums.SituacaoAgendamento;
import br.com.ecodogpark.backend.enums.SituacaoMedicacao;
import br.com.ecodogpark.backend.exception.PetNaoEncontradoException;
import br.com.ecodogpark.backend.mapper.PetMapper;
import br.com.ecodogpark.backend.repository.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
public class FeedMonitorService {
    private final AgendamentoRepository agendamentoRepository;
    private final MedicacaoDoDiaRepository medicacaoDoDiaRepository;
    private final ObservacaoDoDiaRepository observacaoDoDiaRepository;
    private final ParticipacaoDoPetRepository participacaoDoPetRepository;
    private final PetRepository petRepository;

    private final UsuarioService usuarioService;

    public FeedMonitorService(
            AgendamentoRepository agendamentoRepository,
            MedicacaoDoDiaRepository medicacaoDoDiaRepository,
            ObservacaoDoDiaRepository observacaoDoDiaRepository,
            ParticipacaoDoPetRepository participacaoDoPetRepository,
            PetRepository petRepository,
            UsuarioService usuarioService
    ) {
        this.agendamentoRepository = agendamentoRepository;
        this.medicacaoDoDiaRepository = medicacaoDoDiaRepository;
        this.observacaoDoDiaRepository = observacaoDoDiaRepository;
        this.participacaoDoPetRepository = participacaoDoPetRepository;
        this.petRepository = petRepository;
        this.usuarioService = usuarioService;
    }

    public PetFeedMonitorResponse buscarPetParaMonitor(UUID idPet) {
        if (!petRepository.existsById(idPet)) throw new PetNaoEncontradoException("Auluno não encontrado");
        NovoPetResponse pet = PetMapper.entityParaPetResponse(petRepository.findById(idPet).get());
        UsuarioResponse tutor = usuarioService.buscarTutorPorId(pet.idTutor());

        buscarAgendamentoDoPet(idPet);

        return new PetFeedMonitorResponse(
                pet.nome(),
                pet.raca(),
                tutor.nome(),
                pet.observacao(),
                pet.fotoUrl()
        );
    }

    public List<AtividadeDoPetResponse> buscarAtividades(UUID idPet) {
        List<AtividadeDoPetResponse> atividadeDoPetResponses = new ArrayList<>();
        List<ParticipacaoDoPetEntity> atividades =
                participacaoDoPetRepository.buscarAtividadeDoPetAgendadoEConfirmado(idPet, LocalDate.now(ZoneId.of("America/Sao_Paulo")), SituacaoAgendamento.CONFIRMADO);

        for (ParticipacaoDoPetEntity atividade : atividades) {
           AtividadeDoPetResponse response = paraDtoAtividade(atividade);
           atividadeDoPetResponses.add(response);
        }

        return atividadeDoPetResponses;
    }

    public List<MedicacaoDoDiaResponse> buscarMedicacao(UUID idPet) {
        List<MedicacaoDoDiaResponse> medicacaoDoDiaResponses = new ArrayList<>();
        List<MedicacaoDoDiaEntity> medicacoes =
                medicacaoDoDiaRepository.buscarMedicacaoDoDiaAgendadoEConfirmado(idPet, LocalDate.now(ZoneId.of("America/Sao_Paulo")), SituacaoAgendamento.CONFIRMADO);

        for (MedicacaoDoDiaEntity medicacao : medicacoes) {
            MedicacaoDoDiaResponse response = paraDtoMedicacao(medicacao);
            medicacaoDoDiaResponses.add(response);
        }

        return medicacaoDoDiaResponses;
    }

    public List<ObservacaoDoDiaItemResponse> buscarObservacoes(UUID idPet) {
        LocalDate hoje = LocalDate.now(ZoneId.of("America/Sao_Paulo"));
        return observacaoDoDiaRepository.buscarPorPetEDataEAgendamento(
                        idPet, hoje, SituacaoAgendamento.CONFIRMADO)
                .stream()
                .map(this::paraObservacaoDoPetResponse)
                .toList();
    }

    public ObservacaoDoDiaResponse criarObservacao(UUID idPet, ObservacaoDoDiaRequest request) {
        ObservacaoDoDiaEntity observacaoDoDia = new ObservacaoDoDiaEntity();
        preencherObservacao(idPet, observacaoDoDia, request);

        return paraDtoObservacao(observacaoDoDiaRepository.save(observacaoDoDia));
    }

    public AtividadeDoPetResponse atualizarAtividade(Long idParticipacao, UUID idPet, AtividadeDoPetRequest request) {
        ParticipacaoDoPetEntity atividade = obterAtividade(idParticipacao, idPet);
        preencherAtividade(atividade, request);

        return paraDtoAtividade(participacaoDoPetRepository.save(atividade));
    }

    public MedicacaoDoDiaResponse atualizarMedicacao(Long idMedicacao, UUID idPet, MedicacaoDoDiaRequest request) {
        MedicacaoDoDiaEntity medicacao = obterMedicacao(idMedicacao, idPet);
        preencherMedicacao(medicacao, request);

        return paraDtoMedicacao(medicacaoDoDiaRepository.save(medicacao));
    }


    private void preencherObservacao(UUID idPet, ObservacaoDoDiaEntity observacao, ObservacaoDoDiaRequest request) {
        AgendamentosEntity agendamentoEncontrado = buscarAgendamentoDoPet(idPet);

        observacao.setAgendamento(agendamentoEncontrado);
        observacao.setDescricao(request.observacao());
        observacao.setHorario(LocalTime.now());
    }

    private void preencherAtividade(ParticipacaoDoPetEntity atividade, AtividadeDoPetRequest request) {
        validarRequestAtividade(request);

        atividade.setSituacao(request.situacao());
        atividade.setObservacao(normalizarObservacao(request.observacao()));
    }

    private void preencherMedicacao(MedicacaoDoDiaEntity medicacao, MedicacaoDoDiaRequest request) {
        validarRequestMedicacao(request);

        medicacao.setSituacao(request.situacao());
        medicacao.setObservacao(normalizarObservacao(request.observacao()));
    }

    private String normalizarObservacao(String observacao) {
        if (observacao == null || observacao.isBlank()) {
            return "";
        }
        return observacao.trim();
    }

    private ObservacaoDoDiaResponse paraDtoObservacao(ObservacaoDoDiaEntity observacao) {
        return new ObservacaoDoDiaResponse(observacao.getDescricao());
    }

    private ObservacaoDoDiaItemResponse paraObservacaoDoPetResponse(ObservacaoDoDiaEntity observacao) {
        return new ObservacaoDoDiaItemResponse(
                observacao.getIdObservacoes(),
                observacao.getDescricao(),
                observacao.getHorario()
        );
    }

    private AtividadeDoPetResponse paraDtoAtividade(ParticipacaoDoPetEntity atividade) {
        return new AtividadeDoPetResponse(
                atividade.getIdParticipacaoDoPet(),
                atividade.getFkAtividadesDoDia().getFkAtividade().getNome(),
                atividade.getFkAtividadesDoDia().getFkAtividade().getCategoria(),
                atividade.getSituacao(),
                atividade.getObservacao()
        );
    }

    private MedicacaoDoDiaResponse paraDtoMedicacao(MedicacaoDoDiaEntity medicacao) {
        return new MedicacaoDoDiaResponse(
                medicacao.getIdMedicacaoDoDia(),
                medicacao.getFkMedicacaoDoPet().getFkMedicacao().getNome(),
                medicacao.getSituacao(),
                medicacao.getObservacao()
        );
    }

    private AgendamentosEntity buscarAgendamentoDoPet(UUID idPet) {
        return agendamentoRepository.findByFkPetIdPetAndFkCalendarioDataAndSituacao(idPet, LocalDate.now(ZoneId.of("America/Sao_Paulo")), SituacaoAgendamento.CONFIRMADO)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Agendamento não encontrado ou não confirmado"));
    }

    private ParticipacaoDoPetEntity obterAtividade(Long idParticipacao, UUID idPet) {
        return participacaoDoPetRepository.buscarAtividadeDoPetNoAgendamento(idParticipacao, idPet, LocalDate.now(ZoneId.of("America/Sao_Paulo")), SituacaoAgendamento.CONFIRMADO)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Atividade não encontrada"));
    }

    private MedicacaoDoDiaEntity obterMedicacao(Long idMedicacaoDoDia, UUID idPet) {
        return medicacaoDoDiaRepository.buscarMedicacaoDoPetNoAgendamento(idMedicacaoDoDia, idPet, LocalDate.now(ZoneId.of("America/Sao_Paulo")), SituacaoAgendamento.CONFIRMADO)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Medicação não encontrada"));
    }


    private void validarRequestAtividade(AtividadeDoPetRequest request) {
        if (request.situacao() == null || request.situacao() == SituacaoAtividade.PENDENTE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Escolha uma opção válida");
        }

    }

    private void validarRequestMedicacao(MedicacaoDoDiaRequest request) {
        if (request.situacao() == null || request.situacao() == SituacaoMedicacao.PENDENTE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Escolha uma opção válida");
        }

    }
}
