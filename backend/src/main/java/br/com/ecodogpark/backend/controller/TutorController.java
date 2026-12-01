package br.com.ecodogpark.backend.controller;

import br.com.ecodogpark.backend.dto.TutorDTO.request.*;
import br.com.ecodogpark.backend.dto.TutorDTO.response.*;
import br.com.ecodogpark.backend.config.JWTUserData;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import br.com.ecodogpark.backend.service.TutorService;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@Tag(name = "Requisições tutor", description = "Endpoints para requisições relacionadas ao tutor")
@RestController
@RequestMapping("/tutores")
@CrossOrigin(origins = "http://localhost:5173")
public class  TutorController {
    private final TutorService tutorService;

    public TutorController(TutorService tutorService) { this.tutorService = tutorService; }

    @Operation(summary = "Consulta os dados do tutor", description = "Requisição para consultar os dados cadastrais de um tutor através do seu identificador")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Dados do tutor encontrados com sucesso"),
            @ApiResponse(responseCode = "404", description = "Tutor não encontrado", content = @Content)
    })
    @PreAuthorize("hasRole('TUTOR')")
    @GetMapping("/conta/{idTutor}")
    public ResponseEntity<MeusDadosResponse> dadosTutor(@PathVariable UUID idTutor) {
        MeusDadosResponse dadosTutor = tutorService.buscarDados(idTutor);
        return ResponseEntity.ok(dadosTutor);
    }

    @Operation(summary = "Atualiza os dados do tutor", description = "Requisição para atualizar os dados cadastrais de um tutor através do seu identificador")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Dados do tutor atualizados com sucesso"),
            @ApiResponse(responseCode = "400", description = "Informa quais dados estão inválidos", content = @Content),
            @ApiResponse(responseCode = "404", description = "Tutor não encontrado", content = @Content),
            @ApiResponse(responseCode = "409", description = "Dados informados já estão cadastrados", content = @Content)
    })
    @PreAuthorize("hasRole('TUTOR')")
    @PutMapping("/conta/{idTutor}")
    public ResponseEntity<MeusDadosResponse> atualizarTutor(@Valid @RequestBody AtualizarDadosRequest requestTutor,
                                                            @PathVariable UUID idTutor) {
        MeusDadosResponse dadosAtualizados = tutorService.atualizarDados(idTutor, requestTutor);
        return ResponseEntity.ok(dadosAtualizados);
    }

    @Operation(summary = "Atualizar senha do tutor", description = "Atualiza a senha do tutor mediante confirmação da senha atual e envio de uma nova senha.")
    @ApiResponses(value = {
            @ApiResponse(responseCode = "204", description = "Senha atualizada com sucesso"),
            @ApiResponse(responseCode = "404", description = "Tutor não encontrado"),
            @ApiResponse(responseCode = "422", description = "Senha atual incorreta")
    })
    @PreAuthorize("hasRole('TUTOR')")
    @PatchMapping("conta/{idTutor}/senha")
    public ResponseEntity<Void> atualizarSenha(@PathVariable UUID idTutor,
                                               @RequestBody @Valid AtualizarSenhaRequest request,
                                               @Parameter(hidden = true) @AuthenticationPrincipal JWTUserData usuario) {
        if (usuario == null || !idTutor.equals(usuario.userId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Acesso permitido apenas ao próprio tutor");
        }
        tutorService.atualizarSenha(idTutor, request);

        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Listar pets", description = "Requisição para buscar uma lista com todos os pets cadastrados e associados ao identificador do tutor")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Pets encontrados, ou lista vazia"),
            @ApiResponse(responseCode = "404", description = "Tutor não encontrado")
    })
    @PreAuthorize("hasRole('TUTOR')")
    @GetMapping("/{idTutor}/pets")
    public List<PetParaListaResponse> listarPets(
            @Parameter(description = "Identificador do tutor", example = "68736f5d-7587-51fc-9101-46a148dc4852")
            @PathVariable UUID idTutor
    ) { return tutorService.listarPets(idTutor); }

    @Operation(summary = "Consultar ficha e saúde do pet", description = "Retorna os dados cadastrais, vacinas, medicações e alergias do pet pertencente ao tutor autenticado")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Ficha do pet encontrada"),
            @ApiResponse(responseCode = "403", description = "Pet ou tutor não pertence à sessão autenticada"),
            @ApiResponse(responseCode = "404", description = "Tutor ou pet não encontrado")
    })
    @PreAuthorize("hasRole('TUTOR')")
    @GetMapping("/{idTutor}/pets/{idPet}")
    public DetalhesPetResponse detalhesPet(@PathVariable UUID idTutor, @PathVariable UUID idPet,
                                          @Parameter(hidden = true) @AuthenticationPrincipal JWTUserData usuario) {
        if (usuario == null || !idTutor.equals(usuario.userId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Acesso permitido apenas ao próprio tutor");
        }
        return tutorService.buscarDetalhesPet(idTutor, idPet);
    }

    @Operation(summary = "Lista as alergias cadastradas", description = "Requisição para listar todas as alergias disponíveis no catálogo compartilhado entre os tutores")
    @ApiResponses({@ApiResponse(responseCode = "200", description = "Alergias listadas com sucesso")})
    @PreAuthorize("hasRole('TUTOR')")
    @GetMapping("/alergias")
    public ResponseEntity<List<AlergiaResponse>> catalogoAlergias() {
        return ResponseEntity.ok(tutorService.listarAlergias());
    }

    @Operation(summary = "Lista as medicações cadastradas", description = "Requisição para listar todas as medicações disponíveis no catálogo compartilhado entre os tutores")
    @ApiResponses({@ApiResponse(responseCode = "200", description = "Medicações listadas com sucesso")})
    @PreAuthorize("hasRole('TUTOR')")
    @GetMapping("/medicacoes")
    public ResponseEntity<List<MedicacaoResponse>> catalogoMedicacoes() {
        return ResponseEntity.ok(tutorService.listarMedicacoes());
    }

    @Operation(summary = "Lista as vacinas cadastradas", description = "Requisição para listar todas as vacinas disponíveis no catálogo compartilhado entre os tutores")
    @ApiResponses({@ApiResponse(responseCode = "200", description = "Vacinas listadas com sucesso")})
    @PreAuthorize("hasRole('TUTOR')")
    @GetMapping("/vacinas")
    public ResponseEntity<List<VacinaResponse>> catalogoVacinas() {
        return ResponseEntity.ok(tutorService.listarVacinas());
    }

    @Operation(summary = "Cadastra um novo pet", description = "Cria o cadastro do pet e associa vacinas, alergias e medicações informadas. As três listas são obrigatórias; envie [] quando não houver itens.")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Pet cadastrado com sucesso"),
            @ApiResponse(responseCode = "400", description = "Informa quais dados estão inválidos", content = @Content),
            @ApiResponse(responseCode = "404", description = "Tutor não encontrado", content = @Content),
            @ApiResponse(responseCode = "409", description = "Pet já cadastrado", content = @Content)
    })
    @PreAuthorize("hasRole('TUTOR')")
    @PostMapping("/{idTutor}/pets")
        public ResponseEntity<CadastroPetResponse> cadastrarNovoPet(
            @Valid @RequestBody CadastroPetRequest cadastroPetRequest,
            @Parameter(description = "Identificador do tutor", example = "68736f5d-7587-51fc-9101-46a148dc4852")
            @PathVariable UUID idTutor
    ) {
        CadastroPetResponse pet = tutorService.cadastrarNovoPet(cadastroPetRequest, idTutor);
        return ResponseEntity.created(URI.create("/pets/" + pet.idPet())).body(pet);
    }

    @Operation(summary = "Excluir pet", description = "Requisição para excluir o pet, como há muitas entidades relacionadas que dependem do registro do pet, essa exclusão é feita através de um soft delete para que as outras entidades não sejam afetadas")
    @ApiResponses({
            @ApiResponse(responseCode = "204", description = "Pet excluido com sucesso"),
            @ApiResponse(responseCode = "403", description = "Exclusão não permitida pois o identificador do pet não pertence ao identificador do tutor"),
            @ApiResponse(responseCode = "404", description = "Tutor não encontrado")
    })
    @PreAuthorize("hasRole('TUTOR')")
    @DeleteMapping("/{idTutor}/pets/{idPet}")
    public ResponseEntity<Void> excluir(
            @Parameter(description = "Identificador do pet", example = "68736f5d-7587-51fc-9101-46a148dc4852")
            @PathVariable UUID idPet,
            @Parameter(description = "Identificador do tutor", example = "550e8400-e29b-41d4-a716-446655440000")
            @PathVariable UUID idTutor
    ) {
        tutorService.excluir(idTutor ,idPet);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Busca os agendamentos dos Pets de um tutor")
    @ApiResponse(responseCode = "200", description = "Agendamentos encontrados")
    @GetMapping("/{idTutor}/agendamentos")
    public ResponseEntity<List<MeusAgendamentosResponse>> meusAgendamentos(@PathVariable UUID idTutor) {
        return ResponseEntity.ok(tutorService.buscarAgendamentos(idTutor));
    }

    @Operation(summary = "Cadastra uma nova alergia",
            description = "Requisição para cadastrar uma nova alergia no catálogo compartilhado entre os tutores")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Alergia cadastrada com sucesso"),
            @ApiResponse(responseCode = "400", description = "Informa quais dados estão inválidos", content = @Content),
            @ApiResponse(responseCode = "409", description = "Alergia já cadastrada", content = @Content)
    })
    @PreAuthorize("hasRole('TUTOR')")
    @PostMapping("/alergias")
    public ResponseEntity<AlergiaResponse> cadastrarNovaAlergia(@Valid @RequestBody AlergiaRequest request) {
        AlergiaResponse response = tutorService.cadastrarNovaAlergia(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @Operation(summary = "Cadastra uma nova medicação",
            description = "Requisição para cadastrar uma nova medicação no catálogo compartilhado entre os tutores")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Medicação cadastrada com sucesso"),
            @ApiResponse(responseCode = "400", description = "Informa quais dados estão inválidos", content = @Content),
            @ApiResponse(responseCode = "409", description = "Medicação já cadastrada", content = @Content)
    })
    @PreAuthorize("hasRole('TUTOR')")
    @PostMapping("/medicacoes")
    public ResponseEntity<MedicacaoResponse> cadastrarNovaMedicacao(@Valid @RequestBody MedicacaoRequest request) {
        MedicacaoResponse response = tutorService.cadastrarNovaMedicacao(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @Operation(summary = "Atualizar pet", description = "Atualiza os dados do pet e substitui as listas de vacinas, alergias e medicações pelas listas enviadas. As três listas são obrigatórias; envie [] para remover os itens daquela categoria. Medicações com registros no diário são mantidas como inativas para preservar o histórico. Retorna o cadastro completo atualizado.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Pet atualizado com sucesso"),
            @ApiResponse(responseCode = "400", description = "Informa quais dados estão inválidos", content = @Content),
            @ApiResponse(responseCode = "403", description = "Atualização não permitida pois o pet não pertence ao tutor informado", content = @Content),
            @ApiResponse(responseCode = "404", description = "Tutor/ Pet não encontrado")
    })
    @PreAuthorize("hasRole('TUTOR')")
    @PutMapping("/{idTutor}/pets/{idPet}")
    public CadastroPetResponse atualizar(
            @Parameter(description = "Identificador do tutor", example = "68736f5d-7587-51fc-9101-46a148dc4852")
            @PathVariable UUID idTutor,
            @Parameter(description = "Identificador do pet", example = "550e8400-e29b-41d4-a716-446655440000")
            @PathVariable UUID idPet,
            @Valid @RequestBody CadastroPetRequest cadastroPetRequest) {
        return tutorService.atualizarDadosPet(idTutor, idPet, cadastroPetRequest);
    }

    @Operation(summary = "Cadastra uma nova vacina",
            description = "Requisição para cadastrar uma nova vacina no catálogo compartilhado entre os tutores")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Vacina cadastrada com sucesso"),
            @ApiResponse(responseCode = "400", description = "Informa quais dados estão inválidos", content = @Content),
            @ApiResponse(responseCode = "409", description = "Vacina já cadastrada", content = @Content)
    })
    @PreAuthorize("hasRole('TUTOR')")
    @PostMapping("/vacinas")
    public ResponseEntity<VacinaResponse> cadastrarNovaVacina(@Valid @RequestBody VacinaRequest request) {
        VacinaResponse response = tutorService.cadastrarNovaVacina(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }
}
