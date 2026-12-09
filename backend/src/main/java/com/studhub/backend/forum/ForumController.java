package com.studhub.backend.forum;

import java.util.List;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/forum")
public class ForumController {

    private final PostForumRepository postRepo;
    private final ReponseForumRepository reponseRepo;
    private final ForumService forumService;

    public ForumController(PostForumRepository postRepo, ReponseForumRepository reponseRepo,
                           ForumService forumService) {
        this.postRepo = postRepo;
        this.reponseRepo = reponseRepo;
        this.forumService = forumService;
    }

    @GetMapping("/posts")
    public List<PostForum> lister() { return postRepo.lister(); }

    @GetMapping("/posts/{id}")
    public PostForum lire(@PathVariable int id) {
        return postRepo.trouverParId(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Post introuvable"));
    }

    @PostMapping("/posts")
    @ResponseStatus(HttpStatus.CREATED)
    public int poster(@Valid @RequestBody PostRequest p, @AuthenticationPrincipal Jwt jwt) {
        int matricule = Integer.parseInt(jwt.getSubject());
        return postRepo.creer(new PostForum(0, p.titre(), p.descriptionPoste(), null, matricule));
    }

    @GetMapping("/posts/{id}/reponses")
    public List<ReponseForum> reponses(@PathVariable int id) {
        return reponseRepo.listerParPost(id);
    }

    @PostMapping("/posts/{id}/reponses")
    @ResponseStatus(HttpStatus.CREATED)
    public int repondre(@PathVariable int id, @Valid @RequestBody ReponseRequest r,
                        @AuthenticationPrincipal Jwt jwt) {
        postRepo.trouverParId(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Post introuvable"));
        return reponseRepo.creer(id, Integer.parseInt(jwt.getSubject()), r.contenu());
    }
    
    @PostMapping("/reponses/{id}/accepter")
    public String accepter(@PathVariable int id, @AuthenticationPrincipal Jwt jwt) {
        forumService.accepterReponse(Integer.parseInt(jwt.getSubject()), id);
        return "Réponse acceptée";
    }
}