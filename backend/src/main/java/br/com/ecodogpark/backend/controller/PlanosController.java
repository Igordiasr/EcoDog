package br.com.ecodogpark.backend.controller;

import br.com.ecodogpark.backend.dto.PlanoDTO.request.AtualizarPlanoRequest;
import br.com.ecodogpark.backend.dto.PlanoDTO.request.AtualizarStatusRequest;
import br.com.ecodogpark.backend.dto.PlanoDTO.request.CriarPlanoRequest;
import br.com.ecodogpark.backend.dto.PlanoDTO.response.PlanoResponse;
import br.com.ecodogpark.backend.service.PlanosService;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/servicos")
@CrossOrigin(origins = "http://localhost:5173")
@Tag(name = "Serviços e planos", description = "Consulta e gerenciamento dos serviços e planos cadastrados")
public class PlanosController {
    private final PlanosService service;

    public PlanosController(PlanosService service) {
        this.service = service;
    }

    @Operation(summary = "Listar serviços e planos", description = "Lista os serviços ordenados por nome; opcionalmente filtra pelo status ativo ou inativo.")
    @ApiResponse(responseCode = "200", description = "Lista retornada; pode estar vazia")
    @GetMapping
    public List<PlanoResponse> listar(
            @Parameter(description = "Filtra por status: true para ativos, false para inativos", example = "true")
            @RequestParam(required = false) Boolean status) {
        return service.listarTodos(status);
    }

    @Operation(summary = "Buscar serviço ou plano por ID", description = "Retorna os dados do serviço ou plano identificado pelo ID informado.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Registro encontrado"),
            @ApiResponse(responseCode = "404", description = "Serviço ou plano não encontrado", content = @Content)
    })
    @GetMapping("/{id}")
    public PlanoResponse buscar(
            @Parameter(description = "Identificador do serviço ou plano", example = "1")
            @PathVariable Integer id) {
        return service.buscarPorId(id);
    }

    @Operation(summary = "Cadastrar serviço ou plano", description = "Cria um serviço ou plano com os dados informados.")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Registro criado"),
            @ApiResponse(responseCode = "400", description = "Dados inválidos", content = @Content)
    })
    @PreAuthorize("hasRole('ADMINISTRADOR')")
    @PostMapping
    public ResponseEntity<PlanoResponse> criar(@Valid @RequestBody CriarPlanoRequest request) {
        PlanoResponse criado = service.criar(request);
        return ResponseEntity.created(URI.create("/servicos/" + criado.id())).body(criado);
    }

    @Operation(summary = "Atualizar serviço ou plano", description = "Atualiza nome, categoria, modalidade, frequência e valor do registro informado.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Registro atualizado"),
            @ApiResponse(responseCode = "400", description = "Dados inválidos", content = @Content),
            @ApiResponse(responseCode = "404", description = "Serviço ou plano não encontrado", content = @Content)
    })
    @PreAuthorize("hasRole('ADMINISTRADOR')")
    @PutMapping("/{id}")
    public PlanoResponse atualizar(
                                   @Parameter(description = "Identificador do serviço ou plano", example = "1")
                                   @PathVariable Integer id,
                                   @Valid @RequestBody AtualizarPlanoRequest request) {
        return service.atualizar(id, request);
    }

    @Operation(summary = "Alterar status do serviço ou plano", description = "Ativa ou desativa o registro informado.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Status atualizado"),
            @ApiResponse(responseCode = "400", description = "Status inválido ou ausente", content = @Content),
            @ApiResponse(responseCode = "404", description = "Serviço ou plano não encontrado", content = @Content)
    })
    @PreAuthorize("hasRole('ADMINISTRADOR')")
    @PatchMapping("/{id}/status")
    public PlanoResponse atualizarStatus(
                                         @Parameter(description = "Identificador do serviço ou plano", example = "1")
                                         @PathVariable Integer id,
                                         @Valid @RequestBody AtualizarStatusRequest request) {
        return service.atualizarStatus(id, request.status());
    }
}
