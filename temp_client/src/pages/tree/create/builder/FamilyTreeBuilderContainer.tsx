import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Box, Button, FormControlLabel, Grid2, Radio, RadioGroup, Typography } from '@mui/material';
import { Trans } from '@lingui/macro';
import GlobalContext from 'contexts/creators/global';
import { addEdge, Edge, Node, Position, useEdgesState, useNodesState } from '@xyflow/react';
import { useNavigate } from 'react-router';
import { useFormikContext } from 'formik';
import { v4 } from 'uuid';
import { ExpandableNodeData, FamilyMemberDAOV2, FamilyTreeDAOV2, FlowComponentTypes, KinshipType, NodePosition, MemberVisibility } from 'types';
import GenealogyTree from 'pages/tree/layout/GenealogyTree';
import { useCreateFamilyTree } from 'api';
import PageUrls from 'utils/urls';
import MemberSidebar from './MemberSidebar';
import BoxRow from 'components/common/containers/column';
import { treeNodeHeight, treeNodeOffsetX, treeNodeOffsetY, treeNodeWidth } from 'pages/constants';


export const FamilyTreeBuilderContainer: React.FC = () => {
  const [isTreeExpanded, setIsTreeExpanded] = useState(false);
  const { updateModal, clearModal } = useContext(GlobalContext);
  const { mutate: createFamilyTreeMutation, error, isPending } = useCreateFamilyTree();
  const { values, setFieldValue, setValues, resetForm } = useFormikContext<FamilyTreeDAOV2>();
  const navigate = useNavigate();
  const [nodes, setNodes, onNodesChange] = useNodesState<Node<ExpandableNodeData, FlowComponentTypes.expandableNode>>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const requiredFields: (keyof FamilyMemberDAOV2)[] = ['visibility', 'first_name', 'last_name', 'node_id', 'deceased', 'gender'];
  const latestValuesRef: any = useRef({});

  useEffect(() => {
    generateNodeId();
  }, []);

  // keep an always fresh values reference This is necessary for the modal's addRElative,
  // since the attached closure never captures the latest values available,
  // but rather the ones set on the initial node creation, i.e empty
  useEffect(() => {
    latestValuesRef.current = values || {};
    // @ts-ignore
  }, [values]);

  // const onConnect = useCallback(
  //   (params: any) => setEdges((els: any) => addEdge(params, els)),
  //   [],
  // );

  function generateNodeId() {
    const isNew = !values?.current?.node_id;

    if (isNew) {
      const newNodeId = v4();
      setFieldValue('current.node_id', newNodeId);
    }
  }

  const requireFieldsStatus = useCallback((): { valid: boolean; missing: string } => {
    let allValid = true;
    let missing = '';
    const incomingMember = latestValuesRef.current?.current;
    let existingMembers = latestValuesRef.current?.members || {};
    // @ts-ignore
    const targettedMember = latestValuesRef.current?.selected;
    const hasMinRequiredRelatives = !!incomingMember && (!!targettedMember || !Object.keys(existingMembers).length);
    requiredFields.forEach((key: keyof FamilyMemberDAOV2) => {
      if (!latestValuesRef?.current?.current?.[key]) {
        allValid = false;
        missing += `, ${key}`;
      }
    });

    return ({ missing, valid: allValid && hasMinRequiredRelatives });
  }, [values]);

  /**
   * 
   * @param nodeId of the member the dropdown was opened from
   * @param relation 
   * @param meta any extra info. tbd on structure
   */
  function showRelativeModal(meta?: string) {
    const currentVals = requireFieldsStatus();
    const relation = latestValuesRef?.current?.next_kin;
    console.log('RELATION? ', { relation, nextKin: latestValuesRef?.current?.next_kin });

    if (currentVals.valid) {
      updateModal({
        onConfirm: () => addMember(relation, meta),
        buttons: { cancel: true, confirm: true },
        title: <Trans>add_relative</Trans>,
        content: <Box>
          {latestValuesRef?.current?.relation}
        </Box>,
        hidden: false
      });
    } else {
      clearModal();
      updateModal({
        buttons: { cancel: true, confirm: false, cancelText: <Trans>close</Trans> },
        title: <Trans>add_relative</Trans>,
        content: <Trans>missing fields: {currentVals.missing}</Trans>,
        hidden: false
      });
    }
  }

  function calculatePositionFromExistingKin(existingPosition: NodePosition, incomingIsOlder?: boolean): NodePosition {
    let newPosition: { x: number, y: number } = { x: 0, y: 0 };
    const relation = latestValuesRef.current.next_kin;

    switch (relation) {
      case KinshipType.sibling:
        newPosition.y = existingPosition.y;
        // ?V2 order the siblings horizontaly 
        if (incomingIsOlder) {
          newPosition.x = existingPosition.x + treeNodeWidth;
        } else {
          newPosition.x = existingPosition.x - treeNodeWidth;
        }
        break;
      case KinshipType.spouse:
        newPosition.x = existingPosition.x - treeNodeWidth;
        newPosition.y = existingPosition.y;

        break;
      case KinshipType.child:
        // ?V2 order the children horizontaly
        newPosition.y = existingPosition.y - treeNodeHeight;

        break;
      case KinshipType.parent:
        newPosition.y = existingPosition.y - treeNodeHeight;
    }

    return newPosition;
  }

  function backfillMembersRelationshipArrays(existingMemberNodeId: string, selectedRel: KinshipType) {

    const incomingMember = latestValuesRef.current?.current;
    const existingMembers = latestValuesRef.current?.members || {};
    const currentMemberNodeId = incomingMember?.node_id || '';
    let existingHasIncomingAsRelation = false;
    const newNodeId = v4();

    if (incomingMember?.node_id) {
      const newMemberRelationshipArray = [incomingMember.node_id];
      // verify if existing members are related to incoming
      const existingMemberPreviousRelations = existingMembers?.[existingMemberNodeId]?.[selectedRel] || [];
      const incomingHasExistingAsRelation = incomingMember?.[selectedRel]?.includes(existingMemberNodeId);

      if (selectedRel === KinshipType.parent) {
        /* when existing member needs to lookup their parents, we check:
        * all existing parents: update existing member's parents array with their node_ids
        * all existing siblings: update existing member's siblings' parents array with the same parents node_ids
        */
        existingHasIncomingAsRelation = existingMemberPreviousRelations.find(
          (info: { node_id: string, shared_parent: string }) => info.node_id === currentMemberNodeId);
      } else {
        existingHasIncomingAsRelation = existingMemberPreviousRelations.find(
          (d: any) => d === currentMemberNodeId);
      }

      if (existingHasIncomingAsRelation || incomingHasExistingAsRelation) {
        newMemberRelationshipArray.push(existingMembers[existingMemberNodeId].node_id);
        setFieldValue(`members[m]?.[rel]`, [...existingMembers[existingMemberNodeId]?.[selectedRel] || [], { node_id: newNodeId }]);
      }
    }
  };

  /**
   * ## Adds a relative node both on screen and in the form values
   * - Generates a node id for the relative to be filled 
   * - Determine the inverse relation
   * - Add the new id to the current membr's values (the contents of the form on screen) based on that inverse rltion
   * - Lookup other existing members in values that would share the same relation (the one in the params) (exp father means you need to lookup currnt mmbr's siblings)
   * - Resets the 'current' member object from the form
   * - copies it to the relevant kinship array in the members copy of the previous current values.
  * */
  function addMember(relation?: KinshipType, meta?: string) {
    const valuesRef = latestValuesRef?.current || {};
    // @ts-ignore
    const targettedMemberNode = valuesRef?.selected;
    const relativesPosition = valuesRef?.members?.[targettedMemberNode]?.position || { x: 0, y: 0 };
    const incomingMember = valuesRef?.current;
    const position = calculatePositionFromExistingKin(relativesPosition);
    let existingMembers = valuesRef?.members || {};
    const targettedMember = valuesRef?.members?.[targettedMemberNode];
    const newNodeId = v4();
    const hasMinRequiredRelatives = !!incomingMember && (!!targettedMember || !Object.keys(existingMembers).length);
    console.log({ targettedMember, targettedMemberNode, existingMembers, incomingMember });

    /*
    1 add 1st member with no relatives
    2 then, and relatives from first member added onward (no node is rendered until the form has generated at least one member)
    2a fill in new member's direct relation arrays first(if adding a sibling, update both the incoming and the targetted members' siblings array)
    2b update all other relation types:
    -> ADDING NEW MEMBER AS SIBLING
      if targetted member has parents, add them to the incoming member's parents array (I think I added a parent marker for half siblings). 
      Similarly, if targetted member has siblings, add them to the incoming member's siblings array, and add the incoming as sibling to all of those existing siblings, not just the targetted member.
    -> ADDING NEW MEMBER AS CHILD
      loop through targetted member's children, and update siblings array of each, also update incoming's siblings array with all those existing children.
      all siblings must have each other's node_ids in there, but only one time
      loop through targtetted member's spouses and update incoming's parents array with both targetted and the parent. 
      nice to have in the UI would be to ask if existing spouse is the intended parent, or present a choice if more than one partner present.
    -> ADDING NEW MEMBER AS PARENT
      loop through targtted member's parents, update them with incoming as child (the parent marker I mentionned above will be used here to make sure the right parent is chosen)
      loop through targetted member's sibling, update with incoming as an additional parent, depending on if the marker indicates it. Again, I dont see any other relation needing attention here.
    -> ADDING NEW MEMBER AS SPOUSE
      update incoming and targetted with each other as spouses
      loop through targetted's children, update with incoming as an additional parent, depending on if the marker indicates it. I dont see any other relation needing attention here.
    */
    if (hasMinRequiredRelatives) {
      let targettedMembersSiblings = targettedMember?.siblings || [];
      let targettedMembersSpouses = targettedMember?.spouses || [];
      let targettedMembersParents = targettedMember?.parents || [];
      let targettedMembersChildren = targettedMember?.children || [];

      switch (relation) {
        //? -> ADDING NEW MEMBER AS SIBLING **/
        // 1 -if targetted member has parents, add them to the incoming member's parents array
        // 2 - after that, add the incoming member as child to those parents
        // 3 - Similarly, if targetted member has siblings, add them to the incoming member's siblings array, and add the incoming as sibling to all of those existing siblings, not just the targetted member.
        case KinshipType.sibling:
          // 1
          if (targettedMembersParents.length) {
            targettedMembersParents.forEach((p: string) => {
              // 2
              existingMembers[p].children = [...existingMembers[p]?.children || [], incomingMember.node_id];
            });
          }
          // 3 -
          if (targettedMemberNode) {
            incomingMember.siblings = [...incomingMember?.siblings || [], ...targettedMembersSiblings, { node_id: targettedMemberNode }];

            if (targettedMembersSiblings.length) {
              targettedMembersSiblings.forEach((s: { node_id: string }) => {
                existingMembers[s.node_id] = { ...existingMembers[s.node_id], siblings: [...existingMembers[s.node_id]?.siblings || [], ({ node_id: incomingMember.node_id })] };
              });
              targettedMember.siblings.push({ node_id: incomingMember.node_id });
            } else {
              targettedMember.siblings = [{ node_id: incomingMember.node_id }];
            }
          }


          incomingMember.parents = [...incomingMember?.parents || [], ...targettedMembersParents];
          break;

        //? -> ADDING NEW MEMBER AS PARENT **/
        //? V1: start by assuming theyr'e partnered with the existing parents, then implement v2 logic once thats working
        // 1 - add the targetted member as child to the incoming one
        // 2 -if targetted member has parents, add them to the incoming member's spouses array, and vice versa. 
        // ? V2: UI WILL CONFIMR WHO IS THE SPOUS, if any in the near future. 
        // 3 - if targetted member has siblings, add them as children too.
        // ? V2: UI WILL CONFIMR WHICH SIBLINGS are actually the incoming member's children. 
        case KinshipType.parent:
          if (targettedMembersSiblings.length) {
            targettedMembersSiblings.forEach((sib: { node_id: string }) => {
              // 2
              existingMembers[sib.node_id].parents = [...existingMembers[sib.node_id]?.parents || [], incomingMember.node_id];
              //3
              if (incomingMember?.children) {
                incomingMember.children.push(sib.node_id);
              } else {
                incomingMember.children = [sib.node_id];
              }
            });
          }
          // 1,3
          incomingMember.children = [...incomingMember?.children || [], targettedMemberNode];

          if (targettedMembersParents.length) {
            targettedMembersParents.forEach((par: string) => {
              // 2
              existingMembers[par].spouses = [...existingMembers?.[par]?.spouses || [], incomingMember.node_id];

              if (incomingMember?.spouses) {
                // not gong to happen often but will revisit in V2 of this function
                incomingMember.spouses.push(par);
              } else {
                incomingMember.spouses = [par];
              }
            });
          }

          if (targettedMemberNode) {
            existingMembers[targettedMemberNode].parents = [...existingMembers?.[targettedMemberNode]?.parents || [], incomingMember.node_id];
          }

          break;
        //? -> ADDING NEW MEMBER AS SPOUSE **/
        //? -> V2: Confirmation modal for extra spouse/partner **/
        // 1 - Add the targetted as spouse to the incoming and vice versa
        // 2 - if targetted member has children, add them to the incoming member's children array
        // 3 - add the incoming member as parent to those children
        case KinshipType.spouse:
          //1
          incomingMember.spouses = [...incomingMember?.spouses || [], targettedMemberNode];

          if (targettedMembersChildren.length) {
            targettedMembersChildren.forEach((child: string) => {
              // 2
              if (incomingMember?.children) {
                incomingMember.children.push(child);
              } else {
                incomingMember.children = [child];
              }
              // 3
              existingMembers[child].parents = [...existingMembers?.[child]?.parents || [], incomingMember.node_id];
            });
          }

          if (targettedMemberNode) {
            //1
            existingMembers[targettedMemberNode].spouses = [...existingMembers?.[targettedMemberNode]?.spouses || [], incomingMember.node_id];
          }

          break;

        //? -> ADDING NEW MEMBER AS CHILD **/
        //? -> V2: Confirmation modal for other parent, in case targetted already has spouse(s) **/
        // 1 - Add the targetted as parent to the incoming
        // 2 - Add incoming as child to the targetted
        // 3 - if targetted member has children, add them to the incoming member's siblings
        // 4 - Add incoming member as siblings to all thos other children
        // 5 - if targetted has spouses, add incoming as children to each spouse
        // 6 - Add each of those spouses to incoming's parents
        case KinshipType.child:
          if (targettedMembersSpouses.length) {
            console.log({targettedMembersSpouses});
            
            targettedMembersSpouses.forEach((spouse: string) => {
              // 6
              if (incomingMember?.parents) {
                incomingMember.parents.push(spouse);
              } else {
                incomingMember.parents = [spouse];
              }
              // 5
              existingMembers[spouse].children = [...existingMembers?.[spouse]?.children || [], incomingMember.node_id];
            });
          }
          // 1
          incomingMember.parents = [...incomingMember?.parents || [], targettedMemberNode];

          if (targettedMembersChildren.length) {
            // 3
            targettedMembersChildren.forEach((child: string) => {
              if (incomingMember?.siblings) {
                incomingMember.siblings.push({node_id: child});
              } else {
                incomingMember.siblings = [{node_id: child}];
              }
              // 4
              existingMembers[child].siblings = [...existingMembers?.[child]?.siblings || [], { node_id: incomingMember.node_id }];
            });
          }

          if (targettedMemberNode) {
            // 2
            existingMembers[targettedMemberNode].children = [...existingMembers?.[targettedMemberNode]?.children || [], incomingMember.node_id];
          }

          break;
      };

      if (targettedMemberNode) {
        // include any updtes to the targetted member made through the switch statement above
        existingMembers[targettedMemberNode] = targettedMember;
      }

      const updatedValues = {
        ...valuesRef, selected: undefined,
        members: { ...existingMembers, [incomingMember.node_id]: { ...incomingMember, position } }
      };
      // by here, I will have mutated the copy object (existingMembers) with any of the relations needed.
      setValues(updatedValues);
      console.log('AFTER ALL UPDATES: ', { updatedValues });

      // build a node object for each member.
      const updatedNodeList = Object.values(updatedValues.members || {}).map(m => buildNodeFromMemberValues(m));
      const updatedEdgesList = [];
      // @ts-ignore
      setNodes([...updatedNodeList]);
      setFieldValue('current', { node_id: newNodeId })
    } else {
      alert('Missing');
    }
  }

  /**
   * Goes throuhg the list of members, mark each of the nodes from each relations array as either assigned or not.
   * When unassigned, declare an edge linking both
   * return an array of all the edges delcared
   */
  function buildEdges() {
    let existingMembers = latestValuesRef.current?.members || {};
    // const newEdges: {originNode: string, [key: string]: { assigned: boolean} } = {};
    const newEdges = [];
    Object.values(existingMembers).map((m: any) => {
      newEdges.push(...m?.siblings || [], ...m?.parents || []);
    });
  }

  function buildNodeFromMemberValues(member: any) {
    // build the node data for the incoming member
    return {
      id: member.node_id,
      type: FlowComponentTypes.expandableNode,
      data: {
        member,
        selected: false,
        addRelative: (k: KinshipType, meta?: string) => {
          setFieldValue('next_kin', k);
          setFieldValue('selected', member.node_id);
          showRelativeModal(member.node_id);
        },
        onClick: () => ({}),
      },
      position: member?.position || { x: 0, y: 0 },
    };

  }

  function grabProfilePictureFile(f: any) {
    console.log('file', f);

  }

  return (
    <Box sx={mainContainerStyle}>
      <Typography variant='body1'><Trans>graph_mode_tree_intro</Trans></Typography>
      <BoxRow sx={{ justifyContent: 'start' }}>
        <RadioGroup
          aria-labelledby="expand-tree-options-group"
          name="radio-buttons-group"
          value={isTreeExpanded}
          sx={{ display: 'flex', gap: 2, justifyContent: 'start', flexDirection: 'row', width: '30%' }}
        >
          <FormControlLabel
            value={false} control={<Radio size='small' onClick={() => setIsTreeExpanded(false)} />}
            label={
              <Typography variant='body1'
                fontWeight="bold">
                <Trans>expand_sidebar</Trans>
              </Typography>
            }
          />
          <FormControlLabel
            value={true} control={<Radio size='small' onClick={() => setIsTreeExpanded(true)} />}
            label={
              <Typography variant='body1'
                fontWeight="bold">
                <Trans>expand_tree</Trans>
              </Typography>
            }
          />
        </RadioGroup>
      </BoxRow>
      {requireFieldsStatus().valid ? (
        <BoxRow sx={{ justifyContent: 'end', position: 'fixed', top: '30vh', right: '15vw', zIndex: 1000 }}>
          <Trans>adding</Trans> {latestValuesRef?.current?.next_kin || ''}
          <Button variant="contained" color="primary" onClick={() => resetForm()}><Trans>cancel</Trans></Button>
          <Button variant="contained" color="info" onClick={() => showRelativeModal(latestValuesRef?.current?.current?.node_id || '')}><Trans>add_to_tree</Trans></Button>
        </BoxRow>
      ) : ''}
      <Grid2 container display="flex" sx={{ height: '80vh', position: 'relative' }}>
        <Grid2 size={isTreeExpanded ? 1 : 4} display="flex" justifyContent="start" gap={2} flexDirection="column" sx={{ overflow: 'hidden' }}>
          <MemberSidebar />
        </Grid2>
        <Grid2 size={isTreeExpanded ? 11 : 8}>
          <GenealogyTree nodes={nodes} edges={edges} handleNodesChange={onNodesChange} handleEdgesChange={onEdgesChange} />
        </Grid2>
      </Grid2>
    </Box>
  );
};

const mainContainerStyle = {
  width: '100%',
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
  position: 'relative'
};